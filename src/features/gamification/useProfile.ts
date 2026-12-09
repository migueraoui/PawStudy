import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { DEFAULT_PROFILE } from '../../db/defaults';
import { getProfile } from '../../db/profile';
import type { ProfileRow } from '../../db/types';

/** Live profile (XP, level, streak, achievements). */
export function useProfile(): ProfileRow {
  return useLiveQuery(() => getProfile(db), []) ?? DEFAULT_PROFILE;
}
