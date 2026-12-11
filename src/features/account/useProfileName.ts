import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';

/** The student's first name, live ('' until chosen or while loading). */
export function useProfileName(): string {
  return useLiveQuery(async () => (await db.profile.get('me'))?.name ?? '', [], '') ?? '';
}
