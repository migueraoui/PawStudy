import { createContext, useContext } from 'react';
import type { Settings, ThemeId } from '../db/types';

export interface SettingsContextValue {
  settings: Settings;
  /** true once the real values have been read from IndexedDB */
  loaded: boolean;
  /** theme currently applied (after « Suivre le système ») */
  activeTheme: ThemeId;
  update: (patch: Partial<Settings>) => Promise<void>;
}

export const SettingsContext = createContext<SettingsContextValue | null>(null);

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}
