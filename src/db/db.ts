import Dexie, { type EntityTable } from 'dexie';
import type {
  ContentRow,
  ProfileRow,
  ProgressRow,
  RevlogRow,
  SessionRow,
  SettingsRow,
} from './types';

/**
 * Device-local database, always the copy the app reads. It leaves the phone
 * only via the user's own JSON export, or — once signed in — the cloud sync
 * in src/cloud (merged both ways, see src/cloud/sync.ts). Schema documented in docs/CONCEPTION.md §10.2.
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
  content!: EntityTable<ContentRow, 'id'>;

  constructor(name = 'pawstudy') {
    super(name);
    this.version(1).stores({
      progress: '&itemId, deckId, due, state, [deckId+due]',
      revlog: '++id, itemId, review, sessionId',
      sessions: '++id, startedAt',
      profile: '&key',
      settings: '&key',
    });
    // v2: course content downloaded from Firestore (src/content/remote.ts)
    this.version(2).stores({ content: '&id' });
  }
}

export const db = new PawDb();
