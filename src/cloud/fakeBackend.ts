/*
 * Stand-in for ./firebase used only by the end-to-end test build (VITE_E2E=1):
 * CI cannot sign in to a real Google account. Same exports as ./firebase; the
 * « cloud » lives in localStorage so it survives logout and reloads.
 * Production builds never include this file (the import is compiled away).
 */
import type { ContentSource, RemoteCatalog, RemoteDeck } from '../content/remote';
import type { PushDevice } from '../notifications/push';
import type { CloudUser } from './firebase';
import type { RemoteMain, RemoteStore } from './sync';

const USER = 'ps.fake.user';
const CLOUD = 'ps.fake.cloud';
/** { catalog, decks: { [id]: { hash, json } } }: what Firestore `content/` would hold */
const CONTENT = 'ps.fake.content';
/** { [uid]: { [deviceId]: PushDevice } }: what Firestore `users/{uid}/push` would hold */
const PUSH = 'ps.fake.push';

const read = <T>(k: string, fallback: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(k) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (k: string, v: unknown) =>
  v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v));

const listeners = new Set<(u: CloudUser | null) => void>();
const emit = () => {
  const u = read<CloudUser | null>(USER, null);
  listeners.forEach((cb) => cb(u));
};

export function onUser(cb: (u: CloudUser | null) => void): () => void {
  listeners.add(cb);
  queueMicrotask(() => cb(read<CloudUser | null>(USER, null)));
  return () => listeners.delete(cb);
}
export async function finishRedirect(): Promise<void> {}

export async function signInGoogle(): Promise<void> {
  write(USER, { uid: 'google-ilhem', email: 'ilhem@example.com', name: 'Ilhem Test' });
  emit();
}
export async function logOut(): Promise<void> {
  write(USER, null);
  emit();
}

type Cloud = Record<
  string,
  { main: RemoteMain | null; days: Record<string, Record<string, unknown>[]> }
>;

export function storeFor(uid: string): RemoteStore {
  const get = () => read<Cloud>(CLOUD, {})[uid] ?? { main: null, days: {} };
  const put = (v: Cloud[string]) => write(CLOUD, { ...read<Cloud>(CLOUD, {}), [uid]: v });
  return {
    getMain: async () => get().main,
    getDay: async (day) => get().days[day] ?? [],
    write: async (main, days) => {
      put({ main, days: { ...get().days, ...days } });
    },
  };
}

export function contentSource(): ContentSource {
  type Content = { catalog: RemoteCatalog | null; decks: Record<string, RemoteDeck> };
  const get = () => read<Content>(CONTENT, { catalog: null, decks: {} });
  return {
    catalog: async () => get().catalog,
    deck: async (id) => get().decks[id] ?? null,
  };
}

type Push = Record<string, Record<string, PushDevice>>;

export async function pushPublicKey(): Promise<string> {
  return 'BFakeKeyForEndToEndTestsOnly';
}

export async function savePush(uid: string, id: string, device: PushDevice): Promise<void> {
  const all = read<Push>(PUSH, {});
  write(PUSH, { ...all, [uid]: { ...all[uid], [id]: device } });
}

export async function deletePush(uid: string, id: string): Promise<void> {
  const all = read<Push>(PUSH, {});
  const mine = { ...all[uid] };
  delete mine[id];
  write(PUSH, { ...all, [uid]: mine });
}
