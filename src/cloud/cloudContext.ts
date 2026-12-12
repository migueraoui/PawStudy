import { createContext, useContext } from 'react';
import type { PushStore } from '../notifications/push';
import type { CloudUser } from './firebase';

export type CloudStatus = 'loading' | 'signedOut' | 'signedIn';

export interface CloudApi {
  status: CloudStatus;
  user: CloudUser | null;
  syncing: boolean;
  /** time of the last successful sync (ms), across app launches */
  lastSyncAt: number | null;
  /** successful syncs since launch */
  syncCount: number;
  /** just signed in with this account on this phone: progress is being brought back */
  restoring: boolean;
  /** last sync problem: 'offline', a French message, or null */
  syncError: string | null;
  /** rejects with a French message (Error.message), or '' when the user closed the popup */
  signInGoogle(): Promise<void>;
  /**
   * Save, sign out and clear this phone. Rejects with UNSAVED when the last
   * answers could not be saved (offline): pass `force` to sign out anyway.
   */
  signOut(force?: boolean): Promise<void>;
  /** where this phone's reminder subscription is kept (signed in only) */
  push: PushStore | null;
}

export const OFFLINE = 'offline';
export const UNSAVED = 'unsaved';

/** « Ilhem Benali » → « Ilhem » (used to prefill the name step). */
export const firstName = (full: string | null | undefined) =>
  (full ?? '').trim().split(/\s+/)[0] ?? '';

export const CloudContext = createContext<CloudApi | null>(null);

export function useCloud(): CloudApi {
  const c = useContext(CloudContext);
  if (!c) throw new Error('useCloud outside <CloudProvider>');
  return c;
}
