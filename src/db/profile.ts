import { db as defaultDb, type PawDb } from './db';
import { DEFAULT_PROFILE } from './defaults';
import type { ProfileRow } from './types';

export async function getProfile(db: PawDb = defaultDb): Promise<ProfileRow> {
  const row = await db.profile.get('me');
  return { ...DEFAULT_PROFILE, ...row, key: 'me', achievements: { ...(row?.achievements ?? {}) } };
}

export async function putProfile(p: ProfileRow, db: PawDb = defaultDb): Promise<void> {
  await db.profile.put(p);
}
