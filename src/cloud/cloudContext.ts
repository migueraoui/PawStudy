import { createContext, useContext } from 'react';
import type { CloudUser } from './firebase';

export type CloudStatus = 'off' | 'loading' | 'signedOut' | 'signedIn';

export interface CloudApi {
  status: CloudStatus;
  user: CloudUser | null;
  syncing: boolean;
  /** time of the last successful sync (ms), across app launches */
  lastSyncAt: number | null;
  /** successful syncs since launch (the welcome screen waits for the first one) */
  syncCount: number;
  /** last sync problem: 'offline', a French message, or null */
  syncError: string | null;
  /** load Firebase (first time the account panel is shown) */
  enable(): void;
  /** these reject with a French message (Error.message), or '' when the user cancelled */
  signInGoogle(): Promise<void>;
  signInEmail(email: string, password: string): Promise<void>;
  signUpEmail(email: string, password: string): Promise<void>;
  resetPassword(email: string): Promise<void>;
  signOut(): Promise<void>;
  syncNow(): Promise<void>;
  /** after a reset or an import: make the cloud an exact copy of this phone */
  replaceRemote(): Promise<void>;
}

export const OFFLINE = 'offline';

export const CloudContext = createContext<CloudApi | null>(null);

export function useCloud(): CloudApi {
  const c = useContext(CloudContext);
  if (!c) throw new Error('useCloud outside <CloudProvider>');
  return c;
}
