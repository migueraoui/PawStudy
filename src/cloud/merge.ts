import { levelForXp } from '../features/gamification/engine';
import type { ProfileRow, ProgressRow, RevlogRow } from '../db/types';

/*
 * Pure merge rules used by the cloud sync. Two copies of the same student's
 * data (this phone and the cloud) are combined so that nothing is ever lost:
 * - each card keeps the copy that was reviewed most recently;
 * - review history is the union of both (deduplicated);
 * - XP, totals and achievements never go down.
 */

const time = (d: Date | undefined | null) => (d ? new Date(d).getTime() : 0);

/** The more recent of two copies of one card (by last review, then reps; ties keep `a`). */
export function newerProgress(a: ProgressRow, b: ProgressRow): ProgressRow {
  const ta = time(a.last_review);
  const tb = time(b.last_review);
  if (tb > ta) return b;
  if (tb < ta) return a;
  return b.reps > a.reps ? b : a;
}

/** Per-card merge; items present on one side only are kept. Sorted by itemId. */
export function mergeProgress(local: ProgressRow[], remote: ProgressRow[]): ProgressRow[] {
  const out = new Map(local.map((r) => [r.itemId, r]));
  for (const r of remote) {
    const l = out.get(r.itemId);
    out.set(r.itemId, l ? newerProgress(l, r) : r);
  }
  return [...out.values()].sort((x, y) => (x.itemId < y.itemId ? -1 : x.itemId > y.itemId ? 1 : 0));
}

const laterKey = (a: string | null, b: string | null) => ((b ?? '') > (a ?? '') ? b : a);

/** XP / totals / best streak take the max, achievements the union (earliest date). */
export function mergeProfile(a: ProfileRow, b: ProfileRow): ProfileRow {
  const xp = Math.max(a.xp, b.xp);
  const achievements: Record<string, string> = { ...a.achievements };
  for (const [id, when] of Object.entries(b.achievements)) {
    const mine = achievements[id];
    achievements[id] = mine && mine < when ? mine : when;
  }
  // streak, last study day and spare paws travel together: take them from the
  // copy that studied most recently (ties: the longer streak, the more paws)
  const la = a.lastStudyDay ?? '';
  const lb = b.lastStudyDay ?? '';
  const fromB = lb > la || (lb === la && (b.streak > a.streak || b.freezeTokens > a.freezeTokens));
  const day = fromB ? b : a;
  // the most recently chosen name wins
  const named = (b.nameAt ?? 0) > (a.nameAt ?? 0) ? b : a;
  return {
    key: 'me',
    name: named.name ?? null,
    nameAt: named.nameAt ?? 0,
    xp,
    level: Math.max(levelForXp(xp), a.level, b.level),
    streak: day.streak,
    bestStreak: Math.max(a.bestStreak, b.bestStreak, day.streak),
    lastStudyDay: day.lastStudyDay,
    freezeTokens: day.freezeTokens,
    achievements,
    totalReviews: Math.max(a.totalReviews, b.totalReviews),
    bonusDay: laterKey(a.bonusDay, b.bonusDay),
  };
}

/** Stable identity of one review across devices (local ids differ per phone). */
export const revlogKey = (r: Pick<RevlogRow, 'itemId' | 'review'>) =>
  `${r.itemId}@${time(r.review)}`;

/** Day bucket used to split the review history into small cloud documents (UTC date). */
export const revlogDay = (r: Pick<RevlogRow, 'review'>) =>
  new Date(r.review).toISOString().slice(0, 10);

export function groupByDay<T extends Pick<RevlogRow, 'review'>>(rows: T[]): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const r of rows) {
    const k = revlogDay(r);
    const list = out.get(k);
    if (list) list.push(r);
    else out.set(k, [r]);
  }
  return out;
}

/** Rows of `incoming` whose review is not already in `existing`. */
export function missingRevlogs<T extends Pick<RevlogRow, 'itemId' | 'review'>>(
  existing: Pick<RevlogRow, 'itemId' | 'review'>[],
  incoming: T[],
): T[] {
  const seen = new Set(existing.map(revlogKey));
  const out: T[] = [];
  for (const r of incoming) {
    const k = revlogKey(r);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(r);
    }
  }
  return out;
}
