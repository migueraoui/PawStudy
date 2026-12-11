import { createContext, useContext } from 'react';
import type { CloudUser } from './firebase';

export type CloudStatus = 'off' | 'loading' | 'signedOut' | 'signedIn';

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
  /** these reject with a French message (Error.message), or '' when the user cancelled */
  signInGoogle(): Promise<void>;
  signInEmail(email: string, password: string): Promise<void>;
  signUpEmail(email: string, password: string): Promise<void>;
  resetPassword(email: string): Promise<void>;
  /**
   * Save, sign out and clear this phone. Rejects with UNSAVED when the last
   * answers could not be saved (offline): pass `force` to sign out anyway.
   */
  signOut(force?: boolean): Promise<void>;
  syncNow(): Promise<void>;
  /** after a reset or an import: make the cloud an exact copy of this phone */
  replaceRemote(): Promise<void>;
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
