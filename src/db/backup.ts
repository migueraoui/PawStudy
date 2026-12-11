import { db as defaultDb, type PawDb } from './db';
import { DEFAULT_PROFILE } from './defaults';
import { getSettings } from './settings';
import type { ProfileRow, ProgressRow, RevlogRow, SessionRow, SettingsRow } from './types';
import { mirrorToLocalStorage } from '../lib/prefsMirror';

export const BACKUP_APP = 'PawStudy';
export const BACKUP_FORMAT = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  format: number;
  exportedAt: string;
  appVersion: string;
  data: {
    progress: ProgressRow[];
    revlog: RevlogRow[];
    sessions: SessionRow[];
    profile: ProfileRow[];
    settings: SettingsRow[];
  };
}

/** Date fields per table: JSON turns them into ISO strings, import turns them back. */
export const DATE_FIELDS = {
  progress: ['due', 'last_review'],
  revlog: ['review', 'due', 'last_review'],
  sessions: ['startedAt', 'endedAt'],
} as const;

export async function exportBackup(db: PawDb = defaultDb, appVersion = ''): Promise<BackupFile> {
  return db.transaction(
    'r',
    [db.progress, db.revlog, db.sessions, db.profile, db.settings],
    async () => ({
      app: BACKUP_APP,
      format: BACKUP_FORMAT,
      exportedAt: new Date().toISOString(),
      appVersion,
      data: {
        progress: await db.progress.toArray(),
        revlog: await db.revlog.toArray(),
        sessions: await db.sessions.toArray(),
        profile: await db.profile.toArray(),
        settings: await db.settings.toArray(),
      },
    }),
  );
}

export function backupFileName(now = new Date()): string {
  return `pawstudy-sauvegarde-${now.toISOString().slice(0, 10)}.json`;
}

export class BackupError extends Error {}

export function revive<T>(rows: unknown, fields: readonly string[]): T[] {
  if (!Array.isArray(rows)) throw new BackupError('table manquante');
  return rows.map((r) => {
    if (!r || typeof r !== 'object') throw new BackupError('ligne invalide');
    const out: Record<string, unknown> = { ...(r as Record<string, unknown>) };
    for (const f of fields) {
      const v = out[f];
      if (v === undefined || v === null) continue;
      const d = new Date(v as string);
      if (Number.isNaN(d.getTime())) throw new BackupError(`date invalide (${f})`);
      out[f] = d;
    }
    return out as T;
  });
}

/** Parse and check a backup (throws BackupError on anything unexpected). */
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('fichier illisible');
  }
  const b = raw as Partial<BackupFile>;
  if (!b || b.app !== BACKUP_APP) throw new BackupError('ce fichier ne vient pas de PawStudy');
  if (b.format !== BACKUP_FORMAT)
    throw new BackupError('version de sauvegarde non prise en charge');
  const d = (b.data ?? {}) as Partial<BackupFile['data']>;
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    exportedAt: String(b.exportedAt ?? ''),
    appVersion: String(b.appVersion ?? ''),
    data: {
      progress: revive<ProgressRow>(d.progress, DATE_FIELDS.progress),
      revlog: revive<RevlogRow>(d.revlog, DATE_FIELDS.revlog),
      sessions: revive<SessionRow>(d.sessions, DATE_FIELDS.sessions),
      profile: revive<ProfileRow>(d.profile ?? [], []),
      settings: revive<SettingsRow>(d.settings ?? [], []),
    },
  };
}

/** Replace everything on this device with the backup, in one transaction. */
export async function importBackup(backup: BackupFile, db: PawDb = defaultDb): Promise<void> {
  const { data } = backup;
  await db.transaction(
    'rw',
    [db.progress, db.revlog, db.sessions, db.profile, db.settings],
    async () => {
      await Promise.all([
        db.progress.clear(),
        db.revlog.clear(),
        db.sessions.clear(),
        db.profile.clear(),
        db.settings.clear(),
      ]);
      await db.progress.bulkPut(data.progress);
      await db.revlog.bulkPut(data.revlog);
      await db.sessions.bulkPut(data.sessions);
      await db.profile.bulkPut(
        data.profile.map((p) => ({ ...DEFAULT_PROFILE, ...p, key: 'me' as const })),
      );
      if (data.settings[0]) await db.settings.put({ ...data.settings[0], key: 'app' });
    },
  );
  mirrorToLocalStorage(await getSettings(db));
}

/** Erase study progress, history and profile. Settings (theme, limits…) and the name are kept. */
export async function resetProgress(db: PawDb = defaultDb): Promise<void> {
  await db.transaction('rw', [db.progress, db.revlog, db.sessions, db.profile], async () => {
    const before = await db.profile.get('me');
    await Promise.all([
      db.progress.clear(),
      db.revlog.clear(),
      db.sessions.clear(),
      db.profile.clear(),
    ]);
    if (before?.name)
      await db.profile.put({ ...DEFAULT_PROFILE, name: before.name, nameAt: before.nameAt ?? 0 });
  });
}
