import { State, type Card, type Grade, type ReviewLog } from 'ts-fsrs';
import { deckItems } from '../../content/items';
import { loadDeck } from '../../content/loader';
import type { DeckFile, ReviewItem } from '../../content/types';
import type { PawDb } from '../../db/db';
import { getProfile } from '../../db/profile';
import type { ProfileRow, ProgressRow, RevlogRow, Settings } from '../../db/types';
import { studyDayEnd, studyDayKey, studyDayStart } from '../../lib/date';
import { getScheduler, newCard } from '../../srs/scheduler';
import {
  applyDailyBonus,
  applyReview,
  deckAchievements,
  type ReviewOutcome,
} from '../gamification/engine';

export type StudyMode = 'study' | 'cram';

export interface SessionConfig {
  deckId: string;
  section?: string;
  mode: StudyMode;
}

export interface SessionData {
  deck: DeckFile;
  items: ReviewItem[];
  progress: Map<string, ProgressRow>;
  newDoneToday: number;
  reviewsDoneToday: number;
  sessionId: number;
}

/** Load deck + device progress + today's counters, and open a session row. */
export async function loadSession(
  db: PawDb,
  config: SessionConfig,
  now = new Date(),
): Promise<SessionData> {
  const deck = await loadDeck(config.deckId);
  const all = deckItems(deck);
  const items = config.section ? all.filter((i) => i.section === config.section) : all;
  const rows = await db.progress.where('deckId').equals(deck.id).toArray();
  const progress = new Map(rows.map((r) => [r.itemId, r]));
  const today = await db.revlog.where('review').aboveOrEqual(studyDayStart(now)).toArray();
  const studyToday = today.filter((r) => r.mode === 'study' && r.deckId === deck.id);
  const sessionId = await db.sessions.add({
    deckId: deck.id,
    section: config.section,
    mode: config.mode,
    startedAt: now,
    count: 0,
    correct: 0,
    xp: 0,
  });
  return {
    deck,
    items,
    progress,
    newDoneToday: studyToday.filter((r) => r.state === State.New).length,
    reviewsDoneToday: studyToday.filter((r) => r.state === State.Review).length,
    sessionId: sessionId as number,
  };
}

export function dayLimits(data: SessionData, settings: Settings) {
  return {
    newLeft: Math.max(0, settings.newPerDay - data.newDoneToday),
    reviewLeft: Math.max(0, settings.maxReviewsPerDay - data.reviewsDoneToday),
  };
}

export interface UndoEntry {
  itemId: string;
  prevProgress: ProgressRow | null;
  revlogId: number;
  prevProfile: ProfileRow;
  mode: StudyMode;
  rating: Grade;
  wasCorrect: boolean;
  xp: number;
}

export interface AnswerResult {
  progress: ProgressRow | null;
  outcome: ReviewOutcome;
  undo: UndoEntry;
}

/**
 * Record one answer. Study mode: FSRS schedules the item and the new state is
 * saved. Cram mode: the answer is logged but scheduling is left untouched.
 * Everything is written in one transaction.
 */
export async function recordAnswer(
  db: PawDb,
  args: {
    data: SessionData;
    item: ReviewItem;
    rating: Grade;
    settings: Settings;
    mode: StudyMode;
    run: number;
    now: Date;
    durationMs: number;
  },
): Promise<AnswerResult> {
  const { data, item, rating, settings, mode, now } = args;
  const f = getScheduler(settings);
  const prev = data.progress.get(item.itemId) ?? null;
  const card: Card = prev ?? newCard(now);
  const { card: nextCard, log } = f.next(card, now, rating);

  const nextRow: ProgressRow | null =
    mode === 'study'
      ? {
          ...nextCard,
          itemId: item.itemId,
          deckId: item.deckId,
          section: item.section,
          suspended: false,
          orphaned: false,
        }
      : null;

  return db.transaction('rw', [db.progress, db.revlog, db.profile, db.sessions], async () => {
    const profile = await getProfile(db);
    const outcome = applyReview(profile, {
      rating,
      mode,
      now,
      dayKey: studyDayKey(now),
      run: args.run,
    });
    if (nextRow) {
      const all = deckItems(data.deck);
      const progressOf = (id: string) => (id === item.itemId ? nextRow : data.progress.get(id));
      for (const id of deckAchievements(all, progressOf)) {
        if (!outcome.profile.achievements[id]) {
          outcome.profile.achievements[id] = now.toISOString();
          outcome.unlocked.push(id);
        }
      }
    }
    const revlog: RevlogRow = {
      ...(log as ReviewLog),
      itemId: item.itemId,
      deckId: item.deckId,
      durationMs: Math.round(args.durationMs),
      mode,
      xp: outcome.xp,
      sessionId: data.sessionId,
    };
    const revlogId = (await db.revlog.add(revlog)) as number;
    if (nextRow) await db.progress.put(nextRow);
    await db.profile.put(outcome.profile);
    const correct = rating !== 1;
    await db.sessions
      .where('id')
      .equals(data.sessionId)
      .modify((s) => {
        s.count += 1;
        s.correct += correct ? 1 : 0;
        s.xp += outcome.xp;
        s.endedAt = now;
      });
    if (nextRow) data.progress.set(item.itemId, nextRow);
    return {
      progress: nextRow,
      outcome,
      undo: {
        itemId: item.itemId,
        prevProgress: prev,
        revlogId,
        prevProfile: profile,
        mode,
        rating,
        wasCorrect: correct,
        xp: outcome.xp,
      },
    };
  });
}

/** Revert one answer exactly (progress, review log, profile, session counters). */
export async function undoAnswer(db: PawDb, data: SessionData, entry: UndoEntry): Promise<void> {
  await db.transaction('rw', [db.progress, db.revlog, db.profile, db.sessions], async () => {
    if (entry.mode === 'study') {
      if (entry.prevProgress) await db.progress.put(entry.prevProgress);
      else await db.progress.delete(entry.itemId);
    }
    await db.revlog.delete(entry.revlogId);
    await db.profile.put(entry.prevProfile);
    await db.sessions
      .where('id')
      .equals(data.sessionId)
      .modify((s) => {
        s.count = Math.max(0, s.count - 1);
        s.correct = Math.max(0, s.correct - (entry.wasCorrect ? 1 : 0));
        s.xp = Math.max(0, s.xp - entry.xp);
      });
  });
  if (entry.mode === 'study') {
    if (entry.prevProgress) data.progress.set(entry.itemId, entry.prevProgress);
    else data.progress.delete(entry.itemId);
  }
}

export async function grantDailyBonus(db: PawDb, now = new Date()) {
  return db.transaction('rw', db.profile, async () => {
    const profile = await getProfile(db);
    const res = applyDailyBonus(profile, studyDayKey(now));
    if (res.xp > 0) await db.profile.put(res.profile);
    return res;
  });
}

export { studyDayEnd };

/** Fisher–Yates shuffle (cram order). */
export function shuffled<T>(list: readonly T[], rnd = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}
