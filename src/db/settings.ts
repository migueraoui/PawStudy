import { db as defaultDb, type PawDb } from './db';
import { DEFAULT_SETTINGS } from './defaults';
import type { Settings } from './types';
import { mirrorToLocalStorage } from '../lib/prefsMirror';

/** Read settings, filling any missing field with its default (forward-compatible). */
export async function getSettings(db: PawDb = defaultDb): Promise<Settings> {
  const row = await db.settings.get('app');
  if (!row) return { ...DEFAULT_SETTINGS };
  const { key: _key, ...stored } = row;
  return { ...DEFAULT_SETTINGS, ...stored };
}

/** Merge a student's change, stamp it, persist it, and mirror first-paint prefs to localStorage. */
export async function updateSettings(
  patch: Partial<Settings>,
  db: PawDb = defaultDb,
): Promise<Settings> {
  const next = await db.transaction('rw', db.settings, async () => {
    const current = await getSettings(db);
    const merged: Settings = { ...current, ...patch, settingsAt: Date.now() };
    await db.settings.put({ key: 'app', ...merged });
    return merged;
  });
  mirrorToLocalStorage(next);
  return next;
}
