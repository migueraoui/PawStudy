import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { DEFAULT_SETTINGS } from '../db/defaults';
import { getSettings, updateSettings } from '../db/settings';
import type { Settings } from '../db/types';
import { readMirroredTheme } from '../lib/prefsMirror';
import { applyTheme } from '../theme/themeMeta';
import { SettingsContext } from './settingsContext';

/** Initial values from the localStorage mirror so the first render already matches index.html. */
function initialSettings(): Settings {
  return { ...DEFAULT_SETTINGS, theme: readMirroredTheme() ?? DEFAULT_SETTINGS.theme };
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [fallback] = useState(initialSettings);
  const stored = useLiveQuery(() => getSettings(db), []);
  const settings = stored ?? fallback;
  // Always the theme she chose: the phone's light/dark mode plays no part.
  const activeTheme = settings.theme;

  // Apply theme + motion preference to <html>, with a short colour cross-fade on change.
  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.theme !== activeTheme) {
      root.classList.add('theme-transition');
      applyTheme(activeTheme, root);
      const timer = window.setTimeout(() => root.classList.remove('theme-transition'), 450);
      return () => window.clearTimeout(timer);
    }
  }, [activeTheme]);

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = String(settings.reduceMotion);
  }, [settings.reduceMotion]);

  const update = useCallback(async (patch: Partial<Settings>) => {
    await updateSettings(patch, db);
  }, []);

  const value = useMemo(
    () => ({ settings, loaded: stored !== undefined, activeTheme, update }),
    [settings, stored, activeTheme, update],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
