import type { Settings, ThemeId } from '../db/types';

/**
 * A few preferences are mirrored to localStorage so index.html can apply them
 * before React and IndexedDB load (no theme flash). Dexie stays the source of truth.
 */
const KEYS = {
  theme: 'ps.theme',
  reduceMotion: 'ps.reduceMotion',
  hasSeenWelcome: 'ps.hasSeenWelcome',
} as const;

export function mirrorToLocalStorage(s: Settings): void {
  try {
    localStorage.setItem(KEYS.theme, s.theme);
    localStorage.setItem(KEYS.reduceMotion, s.reduceMotion ? '1' : '0');
    localStorage.setItem(KEYS.hasSeenWelcome, s.hasSeenWelcome ? '1' : '0');
  } catch {
    // Private mode / storage disabled: the app still works, it just may flash once.
  }
}

export function readMirroredTheme(): ThemeId | null {
  try {
    const raw = localStorage.getItem(KEYS.theme);
    return raw === 'nuit-rubis' || raw === 'douceur-pastel' ? raw : null;
  } catch {
    return null;
  }
}
