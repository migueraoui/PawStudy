import { Rating, State, type Grade } from 'ts-fsrs';
import type { ProfileRow } from '../../db/types';
import { addDaysKey, daysBetween } from '../../lib/date';

/** XP per answer. Cram (révision libre) gives little so XP always reflects real spaced study. */
export const XP: Record<'study' | 'cram', Record<Grade, number>> = {
  study: { [Rating.Again]: 2, [Rating.Hard]: 5, [Rating.Good]: 10, [Rating.Easy]: 12 } as Record<
    Grade,
    number
  >,
  cram: { [Rating.Again]: 0, [Rating.Hard]: 1, [Rating.Good]: 2, [Rating.Easy]: 2 } as Record<
    Grade,
    number
  >,
};
export const DAILY_BONUS = 50;

/** XP needed to reach each level (index 0 = level 1). */
export const LEVEL_XP = [0, 150, 500, 1200, 2500, 4500, 7500] as const;
export const MAX_LEVEL = LEVEL_XP.length;

export function levelForXp(xp: number): number {
  let level = 1;
  LEVEL_XP.forEach((min, i) => {
    if (xp >= min) level = i + 1;
  });
  return level;
}

/** Progress within the current level: { level, into, span, ratio } (span = 0 at max level). */
export function levelProgress(xp: number) {
  const level = levelForXp(xp);
  const start = LEVEL_XP[level - 1] ?? 0;
  const next = LEVEL_XP[level];
  if (next === undefined) return { level, into: xp - start, span: 0, ratio: 1, next: null };
  return {
    level,
    into: xp - start,
    span: next - start,
    ratio: (xp - start) / (next - start),
    next,
  };
}

export const STREAK_MILESTONES = [5, 10, 20] as const;
export const MAX_FREEZES = 2;

export const ACHIEVEMENTS = [
  'first-card',
  'cards-10',
  'cards-100',
  'cards-500',
  'streak-7',
  'streak-30',
  'run-20',
  'night-owl',
  'early-bird',
  'deck-seen',
  'section-mastered',
  // won in a « Boss de fin de cours » (src/features/boss)
  'boss-first',
  'boss-perfect',
] as const;
export type AchievementId = (typeof ACHIEVEMENTS)[number];

export interface ReviewOutcome {
  profile: ProfileRow;
  xp: number;
  levelUp: number | null;
  /** day streak changed today (first review of the day) */
  streakChanged: boolean;
  freezeUsed: number;
  freezeEarned: boolean;
  unlocked: AchievementId[];
}

interface ReviewContext {
  rating: Grade;
  mode: 'study' | 'cram';
  now: Date;
  dayKey: string;
  /** correct answers in a row in this session, including this one */
  run: number;
}

/** Apply one answer to the profile (pure). Streaks only move on study-mode reviews. */
export function applyReview(before: ProfileRow, ctx: ReviewContext): ReviewOutcome {
  const p: ProfileRow = { ...before, achievements: { ...before.achievements } };
  const xp = XP[ctx.mode][ctx.rating];
  p.xp += xp;
  let streakChanged = false;
  let freezeUsed = 0;
  let freezeEarned = false;

  if (ctx.mode === 'study') {
    p.totalReviews += 1;
    if (p.lastStudyDay !== ctx.dayKey) {
      const gap = p.lastStudyDay ? daysBetween(p.lastStudyDay, ctx.dayKey) : Infinity;
      if (gap === 1) {
        p.streak += 1;
      } else if (Number.isFinite(gap) && gap > 1 && gap - 1 <= p.freezeTokens) {
        // « patte de secours »: missed days are covered by streak freezes
        freezeUsed = gap - 1;
        p.freezeTokens -= freezeUsed;
        p.streak += 1;
      } else {
        p.streak = 1;
      }
      p.lastStudyDay = ctx.dayKey;
      streakChanged = true;
      if (p.streak % 7 === 0 && p.freezeTokens < MAX_FREEZES) {
        p.freezeTokens += 1;
        freezeEarned = true;
      }
      p.bestStreak = Math.max(p.bestStreak, p.streak);
    }
  }

  const unlocked: AchievementId[] = [];
  const unlock = (id: AchievementId, when: boolean) => {
    if (when && !p.achievements[id]) {
      p.achievements[id] = ctx.now.toISOString();
      unlocked.push(id);
    }
  };
  if (ctx.mode === 'study') {
    unlock('first-card', p.totalReviews >= 1);
    unlock('cards-10', p.totalReviews >= 10);
    unlock('cards-100', p.totalReviews >= 100);
    unlock('cards-500', p.totalReviews >= 500);
    unlock('streak-7', p.streak >= 7);
    unlock('streak-30', p.streak >= 30);
    unlock('run-20', ctx.run >= 20);
    const h = ctx.now.getHours();
    unlock('night-owl', h >= 23 || h < 4);
    unlock('early-bird', h >= 4 && h < 7);
  }

  const levelBefore = levelForXp(before.xp);
  p.level = levelForXp(p.xp);
  return {
    profile: p,
    xp,
    levelUp: p.level > levelBefore ? p.level : null,
    streakChanged,
    freezeUsed,
    freezeEarned,
    unlocked,
  };
}

/** An item counts as mastered once it is in review with a stability of at least 21 days. */
export const MASTERED_STABILITY = 21;

interface ItemState {
  state: number;
  stability: number;
}

export function isMastered(p: ItemState | undefined | null): boolean {
  return !!p && p.state === State.Review && p.stability >= MASTERED_STABILITY;
}

/**
 * Deck-wide achievements (pure): « Deck complet vu » when every item has been studied,
 * « Section maîtrisée » when every item of one section is mastered.
 */
export function deckAchievements(
  items: { itemId: string; section: string }[],
  progressOf: (itemId: string) => ItemState | undefined | null,
): AchievementId[] {
  if (items.length === 0) return [];
  const out: AchievementId[] = [];
  if (items.every((i) => (progressOf(i.itemId)?.state ?? State.New) !== State.New))
    out.push('deck-seen');
  const bySection = new Map<string, boolean>();
  for (const i of items)
    bySection.set(
      i.section,
      (bySection.get(i.section) ?? true) && isMastered(progressOf(i.itemId)),
    );
  if ([...bySection.values()].some(Boolean)) out.push('section-mastered');
  return out;
}

/** Bonus when the day's study queue is finished (once per day). */
export function applyDailyBonus(
  before: ProfileRow,
  dayKey: string,
): { profile: ProfileRow; xp: number; levelUp: number | null } {
  if (before.bonusDay === dayKey) return { profile: before, xp: 0, levelUp: null };
  const p = { ...before, xp: before.xp + DAILY_BONUS, bonusDay: dayKey };
  const levelBefore = levelForXp(before.xp);
  p.level = levelForXp(p.xp);
  return { profile: p, xp: DAILY_BONUS, levelUp: p.level > levelBefore ? p.level : null };
}

/** Streak as displayed today: it is broken if the last study day is older than yesterday (and no freeze covers it). */
export function displayedStreak(p: ProfileRow, todayKey: string): number {
  if (!p.lastStudyDay) return 0;
  const gap = daysBetween(p.lastStudyDay, todayKey);
  if (gap <= 1) return p.streak;
  return gap - 1 <= p.freezeTokens ? p.streak : 0;
}

/** Was yesterday's streak lost? (for the encouraging message) */
export function streakLost(p: ProfileRow, todayKey: string): boolean {
  return p.streak > 1 && displayedStreak(p, todayKey) === 0;
}

export { addDaysKey };
