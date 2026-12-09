import Dexie, { type EntityTable } from 'dexie';
import type { ProfileRow, ProgressRow, RevlogRow, SessionRow, SettingsRow } from './types';

/**
 * Device-local database. Nothing here ever leaves the phone (except via the
 * user's own JSON export). Schema documented in docs/CONCEPTION.md §10.2.
 *
 * To change the schema: add a new `this.version(n + 1).stores({...}).upgrade(...)`,
 * never edit an existing version.
 */
export class PawDb extends Dexie {
  progress!: EntityTable<ProgressRow, 'itemId'>;
  revlog!: EntityTable<RevlogRow, 'id'>;
  sessions!: EntityTable<SessionRow, 'id'>;
  profile!: EntityTable<ProfileRow, 'key'>;
  settings!: EntityTable<SettingsRow, 'key'>;

  constructor(name = 'pawstudy') {
    super(name);
    this.version(1).stores({
      progress: '&itemId, deckId, due, state, [deckId+due]',
      revlog: '++id, itemId, review, sessionId',
      sessions: '++id, startedAt',
      profile: '&key',
      settings: '&key',
    });
  }
}

export const db = new PawDb();
