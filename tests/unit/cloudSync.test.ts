import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { createEmptyCard, Rating, State } from 'ts-fsrs';
import { PawDb } from '../../src/db/db';
import { levelForXp } from '../../src/features/gamification/engine';
import { DEFAULT_PROFILE } from '../../src/db/defaults';
import { getProfile } from '../../src/db/profile';
import { getSettings, updateSettings } from '../../src/db/settings';
import type { ProfileRow, ProgressRow, RevlogRow } from '../../src/db/types';
import { mergeProfile, mergeProgress, missingRevlogs } from '../../src/cloud/merge';
import { dayStamp, syncOnce, type RemoteMain, type RemoteStore } from '../../src/cloud/sync';

let n = 0;
const dbs: PawDb[] = [];
const fresh = () => {
  const d = new PawDb(`cloud-test-${n++}`);
  dbs.push(d);
  return d;
};
afterEach(async () => {
  for (const d of dbs.splice(0)) await d.delete();
});

/** In-memory stand-in for Firestore that round-trips through JSON like the real one. */
class FakeStore implements RemoteStore {
  main: RemoteMain | null = null;
  days = new Map<string, Record<string, unknown>[]>();
  dayReads = 0;
  writes = 0;
  async getMain() {
    return this.main ? (JSON.parse(JSON.stringify(this.main)) as RemoteMain) : null;
  }
  async getDay(day: string) {
    this.dayReads++;
    return JSON.parse(JSON.stringify(this.days.get(day) ?? [])) as Record<string, unknown>[];
  }
  async write(
    main: RemoteMain,
    days: Record<string, Record<string, unknown>[]>,
    del: string[] = [],
  ) {
    this.writes++;
    this.main = JSON.parse(JSON.stringify(main)) as RemoteMain;
    for (const [d, rows] of Object.entries(days))
      this.days.set(d, JSON.parse(JSON.stringify(rows)));
    for (const d of del) this.days.delete(d);
  }
}

function card(itemId: string, lastReview: string | null, reps = 1): ProgressRow {
  const base = createEmptyCard(new Date('2026-12-01T08:00:00Z'));
  return {
    ...base,
    itemId,
    deckId: 'neuro.examen',
    section: 'marche',
    suspended: false,
    orphaned: false,
    reps,
    state: lastReview ? State.Review : State.New,
    last_review: lastReview ? new Date(lastReview) : undefined,
    due: new Date('2026-12-20T08:00:00Z'),
  };
}

function review(itemId: string, at: string, xp = 10): RevlogRow {
  return {
    itemId,
    deckId: 'neuro.examen',
    rating: Rating.Good,
    state: State.Review,
    due: new Date(at),
    stability: 3,
    difficulty: 5,
    elapsed_days: 1,
    last_elapsed_days: 1,
    scheduled_days: 3,
    learning_steps: 0,
    review: new Date(at),
    durationMs: 4000,
    mode: 'study',
    xp,
    sessionId: 7,
  } as RevlogRow;
}

async function studied(db: PawDb, items: [string, string][], xp: number) {
  for (const [id, at] of items) {
    await db.progress.put(card(id, at, 2));
    await db.revlog.add(review(id, at));
  }
  await db.profile.put({
    ...DEFAULT_PROFILE,
    xp,
    level: levelForXp(xp),
    totalReviews: items.length,
    lastStudyDay: '2026-12-10',
    streak: 3,
    bestStreak: 3,
  });
  await updateSettings({ hasSeenWelcome: true, theme: 'douceur-pastel' }, db);
}

describe('merge rules', () => {
  it('keeps the most recently reviewed copy of each card', () => {
    const old = card('a', '2026-12-01T10:00:00Z');
    const recent = card('a', '2026-12-05T10:00:00Z');
    expect(mergeProgress([old], [recent])[0]).toBe(recent);
    expect(mergeProgress([recent], [old])[0]).toBe(recent);
    expect(mergeProgress([card('a', null)], [card('b', null)]).map((r) => r.itemId)).toEqual([
      'a',
      'b',
    ]);
  });

  it('never lowers XP and unions achievements', () => {
    const a: ProfileRow = { ...DEFAULT_PROFILE, xp: 900, achievements: { first: '2026-12-01' } };
    const b: ProfileRow = {
      ...DEFAULT_PROFILE,
      xp: 400,
      achievements: { ten: '2026-12-03', first: '2026-12-02' },
    };
    const m = mergeProfile(a, b);
    expect(m.xp).toBe(900);
    expect(m.level).toBe(3);
    expect(m.achievements).toEqual({ first: '2026-12-01', ten: '2026-12-03' });
  });

  it('takes the streak from the copy that studied last', () => {
    const a = { ...DEFAULT_PROFILE, streak: 9, lastStudyDay: '2026-12-01' };
    const b = { ...DEFAULT_PROFILE, streak: 2, lastStudyDay: '2026-12-09' };
    expect(mergeProfile(a, b)).toMatchObject({
      streak: 2,
      lastStudyDay: '2026-12-09',
      bestStreak: 2,
    });
  });

  it('deduplicates reviews across devices by item and time', () => {
    const r = review('a', '2026-12-01T10:00:00Z');
    expect(
      missingRevlogs([r], [{ ...r, id: 99 }, review('b', '2026-12-01T10:00:00Z')]),
    ).toHaveLength(1);
  });
});

describe('syncOnce', () => {
  it('uploads a device, then restores it on a fresh one', async () => {
    const store = new FakeStore();
    const phone = fresh();
    await studied(
      phone,
      [
        ['a', '2026-12-09T10:00:00Z'],
        ['b', '2026-12-10T10:00:00Z'],
      ],
      1300,
    );

    const up = await syncOnce(store, phone);
    expect(up.pushed).toBe(true);
    expect(store.main?.progress).toHaveLength(2);
    expect(store.days.size).toBe(2);

    const newPhone = fresh();
    const down = await syncOnce(store, newPhone);
    expect(down).toMatchObject({ pulledCards: 2, pulledReviews: 2, adoptedSettings: true });
    expect((await getProfile(newPhone)).xp).toBe(1300);
    expect((await getProfile(newPhone)).level).toBe(4);
    expect((await getSettings(newPhone)).theme).toBe('douceur-pastel');
    expect((await newPhone.progress.get('a'))?.last_review).toBeInstanceOf(Date);
    expect(await newPhone.revlog.count()).toBe(2);
  });

  it('keeps the theme chosen at first launch (cloud defaults never overwrite it)', async () => {
    const store = new FakeStore();
    const phone = fresh();
    // signed in: the first save happens before the theme step, with default settings
    await syncOnce(store, phone);
    expect(store.main?.settings?.theme).toBe('nuit-rubis');
    // the student picks Douceur Pastel and finishes the intro, but has not studied yet
    await updateSettings({ theme: 'douceur-pastel', followSystem: false }, phone);
    await updateSettings({ hasSeenWelcome: true }, phone);
    const r = await syncOnce(store, phone);
    expect(r.adoptedSettings).toBe(false);
    expect((await getSettings(phone)).theme).toBe('douceur-pastel');
    expect(store.main?.settings?.theme).toBe('douceur-pastel');
    // and a new phone gets her choice
    const other = fresh();
    expect((await syncOnce(store, other)).adoptedSettings).toBe(true);
    expect((await getSettings(other)).theme).toBe('douceur-pastel');
    expect((await getSettings(other)).hasSeenWelcome).toBe(true);
  });

  it('takes the most recently changed settings across phones', async () => {
    const store = new FakeStore();
    const p1 = fresh();
    const p2 = fresh();
    await updateSettings({ newPerDay: 10, hasSeenWelcome: true }, p1);
    await syncOnce(store, p1);
    await syncOnce(store, p2);
    await new Promise((r) => setTimeout(r, 5));
    await updateSettings({ newPerDay: 30 }, p2);
    await syncOnce(store, p2);
    await syncOnce(store, p1);
    expect((await getSettings(p1)).newPerDay).toBe(30);
  });

  it('is idempotent: a second sync reads no day and writes nothing', async () => {
    const store = new FakeStore();
    const phone = fresh();
    await studied(phone, [['a', '2026-12-09T10:00:00Z']], 100);
    await syncOnce(store, phone);
    const reads = store.dayReads;
    const writes = store.writes;
    const again = await syncOnce(store, phone);
    expect(again).toMatchObject({ pushed: false, pulledCards: 0, pulledReviews: 0 });
    expect(store.dayReads).toBe(reads);
    expect(store.writes).toBe(writes);
  });

  it('merges two phones that studied different cards the same day', async () => {
    const store = new FakeStore();
    const p1 = fresh();
    const p2 = fresh();
    await studied(p1, [['a', '2026-12-10T08:00:00Z']], 200);
    await studied(p2, [['b', '2026-12-10T09:00:00Z']], 50);
    await syncOnce(store, p1);
    await syncOnce(store, p2);
    await syncOnce(store, p1);
    for (const p of [p1, p2]) {
      expect((await p.progress.toArray()).map((r) => r.itemId).sort()).toEqual(['a', 'b']);
      expect(await p.revlog.count()).toBe(2);
      expect((await getProfile(p)).xp).toBe(200);
    }
    expect(store.main?.days['2026-12-10']).toBe(
      dayStamp([review('a', '2026-12-10T08:00:00Z'), review('b', '2026-12-10T09:00:00Z')]),
    );
    // p2 kept its own settings (it had already been set up)
    expect((await syncOnce(store, p2)).adoptedSettings).toBe(false);
  });

  it('does not let an older cloud copy overwrite a newer answer', async () => {
    const store = new FakeStore();
    const p1 = fresh();
    await studied(p1, [['a', '2026-12-01T08:00:00Z']], 10);
    await syncOnce(store, p1);
    await p1.progress.put(card('a', '2026-12-10T08:00:00Z', 5));
    await syncOnce(store, p1);
    expect((await p1.progress.get('a'))?.reps).toBe(5);
    expect((store.main?.progress[0] as { reps: number }).reps).toBe(5);
  });
});

describe('name', () => {
  it('keeps the most recently chosen name when phones merge', () => {
    const a: ProfileRow = { ...DEFAULT_PROFILE, name: 'Ilhem', nameAt: 100 };
    const b: ProfileRow = { ...DEFAULT_PROFILE, name: 'Dr Ilhem', nameAt: 200 };
    expect(mergeProfile(a, b).name).toBe('Dr Ilhem');
    expect(mergeProfile(b, a).name).toBe('Dr Ilhem');
    expect(mergeProfile(a, DEFAULT_PROFILE).name).toBe('Ilhem');
  });

  it('travels to a new phone with the rest of the profile', async () => {
    const store = new FakeStore();
    const p1 = fresh();
    await studied(p1, [['a', '2026-12-09T10:00:00Z']], 100);
    await p1.profile.update('me', { name: 'Ilhem', nameAt: 5 });
    await syncOnce(store, p1);
    const p2 = fresh();
    await syncOnce(store, p2);
    expect((await getProfile(p2)).name).toBe('Ilhem');
  });
});
