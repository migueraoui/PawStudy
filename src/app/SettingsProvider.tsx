import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { DEFAULT_SETTINGS } from '../db/defaults';
import { getSettings, updateSettings } from '../db/settings';
import type { Settings } from '../db/types';
import { readMirroredTheme } from '../lib/prefsMirror';
import { THEME_COLOR, resolveTheme } from '../theme/resolveTheme';
import { SettingsContext } from './settingsContext';

/** Initial values from the localStorage mirror so the first render already matches index.html. */
function initialSettings(): Settings {
  const mirrored = readMirroredTheme();
  return {
    ...DEFAULT_SETTINGS,
    theme: mirrored.theme ?? DEFAULT_SETTINGS.theme,
    followSystem: mirrored.theme ? mirrored.followSystem : true,
  };
}

function useSystemPrefersLight(): boolean {
  const query = '(prefers-color-scheme: light)';
  const [light, setLight] = useState(() =>
    typeof matchMedia === 'function' ? matchMedia(query).matches : false,
  );
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const mql = matchMedia(query);
    const onChange = (e: MediaQueryListEvent) => setLight(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return light;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [fallback] = useState(initialSettings);
  const stored = useLiveQuery(() => getSettings(db), []);
  const settings = stored ?? fallback;
  const systemLight = useSystemPrefersLight();
  const activeTheme = resolveTheme(settings.theme, settings.followSystem, systemLight);

  // Apply theme + motion preference to <html>, with a short colour cross-fade on change.
  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.theme !== activeTheme) {
      root.classList.add('theme-transition');
      root.dataset.theme = activeTheme;
      const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (meta) meta.content = THEME_COLOR[activeTheme];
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
