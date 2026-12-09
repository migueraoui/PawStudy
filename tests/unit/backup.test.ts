import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { exportBackup, importBackup, parseBackup, resetProgress } from '../../src/db/backup';
import { PawDb } from '../../src/db/db';
import { getProfile } from '../../src/db/profile';
import { updateSettings } from '../../src/db/settings';

let n = 0;
const dbs: PawDb[] = [];
const fresh = () => {
  const d = new PawDb(`backup-test-${n++}`);
  dbs.push(d);
  return d;
};
afterEach(async () => {
  for (const d of dbs.splice(0)) await d.delete();
});

async function fill(db: PawDb) {
  await db.progress.put({
    itemId: 'neuro.marche.cerebelleuse',
    deckId: 'neuro.examen',
    section: 'marche',
    suspended: false,
    orphaned: false,
    due: new Date('2026-12-10T08:00:00Z'),
    stability: 4,
    difficulty: 5,
    elapsed_days: 1,
    scheduled_days: 3,
    learning_steps: 0,
    reps: 2,
    lapses: 0,
    state: 2,
    last_review: new Date('2026-12-07T08:00:00Z'),
  });
  await db.revlog.add({
    itemId: 'neuro.marche.cerebelleuse',
    deckId: 'neuro.examen',
    review: new Date('2026-12-07T08:00:00Z'),
    rating: 3,
    state: 1,
    due: new Date('2026-12-07T08:00:00Z'),
    stability: 1,
    difficulty: 5,
    elapsed_days: 0,
    last_elapsed_days: 0,
    scheduled_days: 3,
    learning_steps: 0,
    durationMs: 5000,
    mode: 'study',
    xp: 10,
    sessionId: 1,
  });
  await db.profile.put({ ...(await getProfile(db)), xp: 320, streak: 4 });
  await updateSettings({ theme: 'douceur-pastel', newPerDay: 15 }, db);
}

describe('backup', () => {
  it('round-trips through JSON with dates restored', async () => {
    const a = fresh();
    await fill(a);
    const json = JSON.stringify(await exportBackup(a, '1.0.0'));
    const b = fresh();
    await importBackup(parseBackup(json), b);
    const row = await b.progress.get('neuro.marche.cerebelleuse');
    expect(row?.due).toBeInstanceOf(Date);
    expect(row?.due.toISOString()).toBe('2026-12-10T08:00:00.000Z');
    const logs = await b.revlog.toArray();
    expect(logs).toHaveLength(1);
    expect(logs[0]?.review).toBeInstanceOf(Date);
    expect((await getProfile(b)).xp).toBe(320);
    expect((await b.settings.get('app'))?.newPerDay).toBe(15);
  });

  it('import replaces what was there', async () => {
    const a = fresh();
    await fill(a);
    const empty = await exportBackup(fresh());
    await importBackup(parseBackup(JSON.stringify(empty)), a);
    expect(await a.progress.count()).toBe(0);
    expect(await a.revlog.count()).toBe(0);
  });

  it('rejects files that are not PawStudy backups', () => {
    expect(() => parseBackup('not json')).toThrow(/illisible/);
    expect(() => parseBackup('{"app":"Other"}')).toThrow(/PawStudy/);
    expect(() => parseBackup('{"app":"PawStudy","format":99}')).toThrow(/version/);
    expect(() =>
      parseBackup(
        JSON.stringify({
          app: 'PawStudy',
          format: 1,
          data: { progress: [{ due: 'nope' }], revlog: [], sessions: [] },
        }),
      ),
    ).toThrow(/date/);
  });

  it('reset clears progress but keeps settings', async () => {
    const a = fresh();
    await fill(a);
    await resetProgress(a);
    expect(await a.progress.count()).toBe(0);
    expect(await a.revlog.count()).toBe(0);
    expect((await getProfile(a)).xp).toBe(0);
    expect((await a.settings.get('app'))?.theme).toBe('douceur-pastel');
  });
});
