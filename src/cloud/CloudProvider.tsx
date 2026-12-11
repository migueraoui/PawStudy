import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { liveQuery } from 'dexie';
import { db } from '../db/db';
import { CloudContext, OFFLINE, type CloudApi, type CloudStatus } from './cloudContext';
import { cloudErrorText } from './errors';
import type { CloudUser } from './firebase';
import { replaceRemote, syncOnce, type RemoteStore } from './sync';

type Backend = typeof import('./firebase');

/** set once signed in: Firebase is then loaded at launch to restore the session */
const FLAG = 'ps.cloud';
const LAST = 'ps.cloudLastSync';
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

/** Wrap a Firebase failure as an Error whose message is ready to show ('' = cancelled). */
const friendly = (e: unknown) => new Error(cloudErrorText(e));

export function CloudProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<CloudStatus>(() =>
    readLS(FLAG) === '1' ? 'loading' : 'off',
  );
  const [user, setUser] = useState<CloudUser | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncCount, setSyncCount] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(() => Number(readLS(LAST)) || null);

  const backend = useRef<Promise<Backend> | null>(null);
  const store = useRef<RemoteStore | null>(null);
  const running = useRef(false);
  const again = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const lastPrint = useRef('');

  const runSync = useCallback(async () => {
    const s = store.current;
    if (!s) return;
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    setSyncing(true);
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
    } catch (e) {
      setSyncError(navigator.onLine === false ? OFFLINE : cloudErrorText(e) || OFFLINE);
    } finally {
      running.current = false;
      setSyncing(false);
    }
  }, []);

  const load = useCallback((): Promise<Backend> => {
    if (!backend.current) {
      const p = import('./firebase');
      backend.current = p;
      p.then((b) => {
        b.onUser((u) => {
          setUser(u);
          setStatus(u ? 'signedIn' : 'signedOut');
          store.current = u ? b.storeFor(u.uid) : null;
          if (u) {
            writeLS(FLAG, '1');
            void runSync();
          }
        });
        b.finishRedirect().catch((e: unknown) => {
          const msg = cloudErrorText(e);
          if (msg) setSyncError(msg);
        });
      }).catch(() => {
        backend.current = null;
        setStatus('signedOut');
        setSyncError(OFFLINE);
      });
    }
    return backend.current;
  }, [runSync]);

  // Signed in before: restore the session at launch.
  useEffect(() => {
    if (readLS(FLAG) === '1') void load();
  }, [load]);

  // While signed in: save a few seconds after changes, when the app is hidden, and when back online.
  useEffect(() => {
    if (status !== 'signedIn') return;
    const fire = () => {
      window.clearTimeout(timer.current);
      timer.current = undefined;
      void runSync();
    };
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
    window.addEventListener('online', fire);
    return () => {
      sub.unsubscribe();
      window.clearTimeout(timer.current);
      timer.current = undefined;
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('online', fire);
    };
  }, [status, runSync]);

  const api = useMemo<CloudApi>(() => {
    const act = async (fn: (b: Backend) => Promise<void>) => {
      const b = await load();
      try {
        await fn(b);
      } catch (e) {
        throw friendly(e);
      }
    };
    return {
      status,
      user,
      syncing,
      lastSyncAt,
      syncCount,
      syncError,
      enable: () => void load().catch(() => undefined),
      signInGoogle: () => act((b) => b.signInGoogle()),
      signInEmail: (email, pw) => act((b) => b.signInEmail(email.trim(), pw)),
      signUpEmail: (email, pw) => act((b) => b.signUpEmail(email.trim(), pw)),
      resetPassword: (email) => act((b) => b.resetPassword(email.trim())),
      signOut: () =>
        act(async (b) => {
          await b.logOut();
          store.current = null;
          writeLS(FLAG, null);
        }),
      syncNow: runSync,
      replaceRemote: async () => {
        if (!store.current) return;
        try {
          await replaceRemote(store.current);
          lastPrint.current = await fingerprint();
        } catch (e) {
          throw friendly(e);
        }
      },
    };
  }, [status, user, syncing, lastSyncAt, syncCount, syncError, load, runSync]);

  return <CloudContext.Provider value={api}>{children}</CloudContext.Provider>;
}
