/*
 * Everything that talks to Firebase. Loaded lazily (dynamic import) so people
 * who never sign in never download it.
 */
import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  getRedirectResult,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, getFirestore, writeBatch } from 'firebase/firestore/lite';
import type { ContentSource, RemoteCatalog, RemoteDeck } from '../content/remote';
import { firebaseConfig } from './config';
import type { RemoteMain, RemoteStore } from './sync';

export interface CloudUser {
  uid: string;
  email: string | null;
  name: string | null;
}

const app = initializeApp(firebaseConfig());
const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver,
});
auth.languageCode = 'fr';
const fs = getFirestore(app);

const toUser = (u: User | null): CloudUser | null =>
  u ? { uid: u.uid, email: u.email, name: u.displayName } : null;

export function onUser(cb: (u: CloudUser | null) => void): () => void {
  return onAuthStateChanged(auth, (u) => cb(toUser(u)));
}

/** Finish a redirect sign-in started on a previous page load (errors are surfaced). */
export async function finishRedirect(): Promise<void> {
  await getRedirectResult(auth);
}

export async function signInGoogle(): Promise<void> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    // Popups are blocked in some installed-app / in-app browsers: fall back to a full redirect.
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw e;
  }
}

export async function logOut(): Promise<void> {
  await signOut(auth);
}

/** Course content (read-only for students; see src/content/remote.ts). */
export function contentSource(): ContentSource {
  const catalogRef = doc(fs, 'content', 'catalog');
  return {
    async catalog() {
      const snap = await getDoc(catalogRef);
      return snap.exists() ? (snap.data() as RemoteCatalog) : null;
    },
    async deck(id) {
      const snap = await getDoc(doc(catalogRef, 'decks', id));
      return snap.exists() ? (snap.data() as RemoteDeck) : null;
    },
  };
}

/** Firestore batches hold at most 500 writes; keep a margin. */
const BATCH = 400;

export function storeFor(uid: string): RemoteStore {
  const mainRef = doc(fs, 'users', uid);
  const dayRef = (day: string) => doc(fs, 'users', uid, 'days', day);
  return {
    async getMain() {
      const snap = await getDoc(mainRef);
      return snap.exists() ? (snap.data() as RemoteMain) : null;
    },
    async getDay(day) {
      const snap = await getDoc(dayRef(day));
      const rows = snap.exists() ? (snap.data().revlog as unknown) : [];
      return Array.isArray(rows) ? (rows as Record<string, unknown>[]) : [];
    },
    async write(main, days, deleteDays = []) {
      const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = [
        ...Object.entries(days).map(([d, revlog]) => (b: ReturnType<typeof writeBatch>) => {
          b.set(dayRef(d), { revlog });
        }),
        ...deleteDays.map((d) => (b: ReturnType<typeof writeBatch>) => {
          b.delete(dayRef(d));
        }),
      ];
      // days first, the main document last: its stamps only ever describe days already saved
      for (let i = 0; i < ops.length; i += BATCH) {
        const b = writeBatch(fs);
        ops.slice(i, i + BATCH).forEach((op) => op(b));
        await b.commit();
      }
      const last = writeBatch(fs);
      last.set(mainRef, main);
      await last.commit();
    },
  };
}
