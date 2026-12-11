/*
 * Stand-in for ./firebase used only by the end-to-end test build (VITE_E2E=1):
 * CI cannot sign in to a real Google account. Same exports as ./firebase; the
 * « cloud » lives in localStorage so it survives logout and reloads.
 * Production builds never include this file (the import is compiled away).
 */
import type { CloudUser } from './firebase';
import type { RemoteMain, RemoteStore } from './sync';

const USER = 'ps.fake.user';
const CLOUD = 'ps.fake.cloud';
const ACCOUNTS = 'ps.fake.accounts';

const read = <T>(k: string, fallback: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(k) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (k: string, v: unknown) =>
  v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v));
const fail = (code: string) => Object.assign(new Error(code), { code });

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
export async function signInEmail(email: string, password: string): Promise<void> {
  const acc = read<Record<string, string>>(ACCOUNTS, {});
  if (acc[email] !== password) throw fail('auth/invalid-credential');
  write(USER, { uid: `email-${email}`, email, name: null });
  emit();
}
export async function signUpEmail(email: string, password: string): Promise<void> {
  const acc = read<Record<string, string>>(ACCOUNTS, {});
  if (acc[email]) throw fail('auth/email-already-in-use');
  if (password.length < 6) throw fail('auth/weak-password');
  write(ACCOUNTS, { ...acc, [email]: password });
  return signInEmail(email, password);
}
export async function resetPassword(): Promise<void> {}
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
    write: async (main, days, deleteDays = []) => {
      const cur = get();
      const next = { main, days: { ...cur.days, ...days } };
      for (const d of deleteDays) delete next.days[d];
      put(next);
    },
  };
}
