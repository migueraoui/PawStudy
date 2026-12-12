import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { liveQuery } from 'dexie';
import { refreshContent } from '../content/remote';
import { db } from '../db/db';
import { clearLocalProgress } from '../db/profile';
import { disablePush, refreshPush, type PushStore } from '../notifications/push';
import { CloudContext, OFFLINE, UNSAVED, type CloudApi, type CloudStatus } from './cloudContext';
import { cloudErrorText } from './errors';
import type { CloudUser } from './firebase';
import { syncOnce, type RemoteStore } from './sync';

type Backend = typeof import('./firebase');

/** The real Firebase, or (end-to-end test build only) an in-browser stand-in. */
const loadBackend = (): Promise<Backend> =>
  import.meta.env.VITE_E2E === '1' ? import('./fakeBackend') : import('./firebase');

/** time of the last successful save (ms) */
const LAST = 'ps.cloudLastSync';
/** account whose data this phone holds: another account never sees or merges it */
const UID = 'ps.cloudUid';
/** wait this long after the last change before saving (answers come in bursts) */
const DEBOUNCE_MS = 4000;

const readLS = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const writeLS = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* private mode */
  }
};

/** Changes when something worth saving changed on this phone. */
const fingerprint = async () =>
  JSON.stringify(
    await Promise.all([
      db.revlog.count(),
      db.progress.count(),
      db.profile.get('me'),
      db.settings.get('app'),
    ]),
  );

const pushStore = (b: Backend, uid: string): PushStore => ({
  publicKey: () => b.pushPublicKey(),
  save: (id, device) => b.savePush(uid, id, device),
  remove: (id) => b.deletePush(uid, id),
});

/** Wrap a Firebase failure as an Error whose message is ready to show ('' = cancelled). */
const friendly = (e: unknown) => new Error(cloudErrorText(e));

/**
 * Account + cloud save. Firebase loads at launch (the app needs an account);
 * the phone's IndexedDB stays the copy the app reads, so a signed-in student
 * keeps working offline and is saved when the network comes back.
 */
export function CloudProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<CloudStatus>('loading');
  const [user, setUser] = useState<CloudUser | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncCount, setSyncCount] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(() => Number(readLS(LAST)) || null);

  const backend = useRef<Promise<Backend> | null>(null);
  const store = useRef<RemoteStore | null>(null);
  const running = useRef<Promise<boolean> | null>(null);
  const again = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const lastPrint = useRef('');

  /** Save now (merging both ways). Resolves true when everything is in the cloud. */
  const runSync = useCallback((): Promise<boolean> => {
    if (running.current) {
      again.current = true;
      return running.current;
    }
    const s = store.current;
    if (!s) return Promise.resolve(false);
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setSyncing(true);
    const job = (async () => {
      try {
        do {
          again.current = false;
          await syncOnce(s);
          lastPrint.current = await fingerprint();
        } while (again.current);
        const now = Date.now();
        writeLS(LAST, String(now));
        setLastSyncAt(now);
        setSyncCount((c) => c + 1);
        setSyncError(null);
        return true;
      } catch (e) {
        setSyncError(navigator.onLine === false ? OFFLINE : cloudErrorText(e) || OFFLINE);
        return false;
      } finally {
        running.current = null;
        setSyncing(false);
      }
    })();
    running.current = job;
    return job;
  }, []);

  /** Download new courses and questions, if any (failures keep the current copy). */
  const updateContent = useCallback(async (b: Backend) => {
    try {
      await refreshContent(b.contentSource());
    } catch (e) {
      console.warn('[content] not updated', e);
    }
  }, []);

  const load = useCallback((): Promise<Backend> => {
    if (!backend.current) {
      const p = loadBackend();
      backend.current = p;
      p.then((b) => {
        b.onUser((u) => {
          void (async () => {
            if (!u) {
              store.current = null;
              setUser(null);
              setRestoring(false);
              setStatus('signedOut');
              return;
            }
            const previous = readLS(UID);
            // another account's progress must never mix with this one
            if (previous && previous !== u.uid) await clearLocalProgress();
            const fresh = previous !== u.uid;
            writeLS(UID, u.uid);
            store.current = b.storeFor(u.uid);
            setUser(u);
            setRestoring(fresh);
            setStatus('signedIn');
            await runSync();
            setRestoring(false);
            void updateContent(b);
            void refreshPush(pushStore(b, u.uid)).catch(() => undefined);
          })();
        });
        b.finishRedirect().catch((e: unknown) => {
          const msg = cloudErrorText(e);
          if (msg) setSyncError(msg);
        });
      }).catch(() => {
        // first launch with no network: the sign-in screen explains it
        backend.current = null;
        setSyncError(OFFLINE);
        setStatus('signedOut');
      });
    }
    return backend.current;
  }, [runSync, updateContent]);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  // While signed in: save a few seconds after changes, when the app is hidden, and when back online.
  useEffect(() => {
    if (status !== 'signedIn') return;
    const fire = () => void runSync();
    const sub = liveQuery(fingerprint).subscribe({
      next: (fp) => {
        if (fp === lastPrint.current) return;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(fire, DEBOUNCE_MS);
      },
    });
    const onHide = () => {
      if (document.visibilityState === 'hidden' && timer.current !== undefined) fire();
    };
    document.addEventListener('visibilitychange', onHide);
    const onOnline = () => {
      fire();
      void backend.current?.then(updateContent);
    };
    window.addEventListener('online', onOnline);
    return () => {
      sub.unsubscribe();
      window.clearTimeout(timer.current);
      timer.current = undefined;
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('online', onOnline);
    };
  }, [status, runSync, updateContent]);

  const api = useMemo<CloudApi>(() => {
    const act = async (fn: (b: Backend) => Promise<void>) => {
      let b: Backend;
      try {
        b = await load();
      } catch {
        throw new Error(cloudErrorText({ code: 'auth/network-request-failed' }));
      }
      try {
        await fn(b);
      } catch (e) {
        throw friendly(e);
      }
    };
    return {
      status,
      user,
      restoring,
      syncing,
      lastSyncAt,
      syncCount,
      syncError,
      push: user
        ? {
            publicKey: async () => (await load()).pushPublicKey(),
            save: async (id, device) => (await load()).savePush(user.uid, id, device),
            remove: async (id) => (await load()).deletePush(user.uid, id),
          }
        : null,
      signInGoogle: () => act((b) => b.signInGoogle()),
      signOut: async (force = false) => {
        if (!force && store.current && !(await runSync())) throw new Error(UNSAVED);
        // the next account on this phone must not get this one's reminders
        await act(async (b) => {
          if (user) await disablePush(pushStore(b, user.uid)).catch(() => undefined);
          await b.logOut();
        });
        store.current = null;
        await clearLocalProgress();
        writeLS(UID, null);
        writeLS(LAST, null);
        lastPrint.current = '';
        setLastSyncAt(null);
        setSyncError(null);
      },
    };
  }, [status, user, restoring, syncing, lastSyncAt, syncCount, syncError, load, runSync]);

  return <CloudContext.Provider value={api}>{children}</CloudContext.Provider>;
}
