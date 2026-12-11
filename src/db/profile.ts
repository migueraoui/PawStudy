import { db as defaultDb, type PawDb } from './db';
import { DEFAULT_PROFILE } from './defaults';
import type { ProfileRow } from './types';

export async function getProfile(db: PawDb = defaultDb): Promise<ProfileRow> {
  const row = await db.profile.get('me');
  return { ...DEFAULT_PROFILE, ...row, key: 'me', achievements: { ...(row?.achievements ?? {}) } };
}

/** Set the first name shown across the app (synced with the account). */
export async function setProfileName(name: string, db: PawDb = defaultDb): Promise<void> {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 40);
  await db.transaction('rw', db.profile, async () => {
    const p = await getProfile(db);
    await db.profile.put({ ...p, name: clean || null, nameAt: Date.now() });
  });
}

/** Everything that changes on this phone's local data (used to wipe it on logout). */
export async function clearLocalProgress(db: PawDb = defaultDb): Promise<void> {
  await db.transaction('rw', [db.progress, db.revlog, db.sessions, db.profile], async () => {
    await Promise.all([
      db.progress.clear(),
      db.revlog.clear(),
      db.sessions.clear(),
      db.profile.clear(),
    ]);
  });
}

export async function putProfile(p: ProfileRow, db: PawDb = defaultDb): Promise<void> {
  await db.profile.put(p);
}
