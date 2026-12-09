import { Rating, State } from 'ts-fsrs';
import type { ProgressRow, RevlogRow } from '../../db/types';
import { addDaysKey, daysBetween, studyDayKey } from '../../lib/date';
import { isMastered } from '../gamification/engine';

export interface DayCount {
  key: string;
  count: number;
}

/** Reviews (both modes) per study day, oldest first, ending today. */
export function reviewsByDay(
  logs: Pick<RevlogRow, 'review'>[],
  now: Date,
  days: number,
): DayCount[] {
  const today = studyDayKey(now);
  const counts = new Map<string, number>();
  for (const l of logs) {
    const k = studyDayKey(new Date(l.review));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return Array.from({ length: days }, (_, i) => {
    const key = addDaysKey(today, i - (days - 1));
    return { key, count: counts.get(key) ?? 0 };
  });
}

/**
 * True retention: share of study-mode answers on cards already in review
 * (not new, not learning) that were not « Encore ». null under 1 answer.
 */
export function trueRetention(
  logs: Pick<RevlogRow, 'review' | 'mode' | 'state' | 'rating'>[],
  now: Date,
  days: number,
): { rate: number | null; n: number } {
  const from = addDaysKey(studyDayKey(now), -(days - 1));
  const relevant = logs.filter(
    (l) =>
      l.mode === 'study' && l.state === State.Review && studyDayKey(new Date(l.review)) >= from,
  );
  const ok = relevant.filter((l) => l.rating !== Rating.Again).length;
  return { rate: relevant.length ? ok / relevant.length : null, n: relevant.length };
}

/** Items falling due on each of the next `days` study days; day 0 includes everything overdue. */
export function forecast(
  rows: Pick<ProgressRow, 'due' | 'state' | 'suspended' | 'orphaned'>[],
  now: Date,
  days: number,
): DayCount[] {
  const today = studyDayKey(now);
  const out = Array.from({ length: days }, (_, i) => ({ key: addDaysKey(today, i), count: 0 }));
  for (const r of rows) {
    if (r.state === State.New || r.suspended || r.orphaned) continue;
    const d = Math.max(0, daysBetween(today, studyDayKey(new Date(r.due))));
    const slot = out[d];
    if (slot) slot.count += 1;
  }
  return out;
}

export type StateBucket = 'new' | 'learning' | 'relearning' | 'review' | 'mastered';
export const STATE_ORDER: StateBucket[] = ['new', 'learning', 'review', 'relearning', 'mastered'];

export function bucketOf(p: Pick<ProgressRow, 'state' | 'stability'> | undefined): StateBucket {
  if (!p || p.state === State.New) return 'new';
  if (p.state === State.Learning) return 'learning';
  if (p.state === State.Relearning) return 'relearning';
  return isMastered(p) ? 'mastered' : 'review';
}

export function stateCounts(
  itemIds: string[],
  progress: Map<string, Pick<ProgressRow, 'state' | 'stability'>>,
): Record<StateBucket, number> {
  const out: Record<StateBucket, number> = {
    new: 0,
    learning: 0,
    relearning: 0,
    review: 0,
    mastered: 0,
  };
  for (const id of itemIds) out[bucketOf(progress.get(id))] += 1;
  return out;
}

export interface SectionProgress {
  id: string;
  total: number;
  seen: number;
  mastered: number;
}

export function sectionProgress(
  sections: { id: string }[],
  items: { itemId: string; section: string }[],
  progress: Map<string, Pick<ProgressRow, 'state' | 'stability'>>,
): SectionProgress[] {
  return sections.map((s) => {
    const list = items.filter((i) => i.section === s.id);
    const states = list.map((i) => progress.get(i.itemId));
    return {
      id: s.id,
      total: list.length,
      seen: states.filter((p) => p && p.state !== State.New).length,
      mastered: states.filter((p) => isMastered(p)).length,
    };
  });
}

/** Heat-map intensity: 0 = no review, 1–4 = ramp steps. */
export const HEAT_STEPS = [1, 10, 20, 40] as const;
export function heatLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count < HEAT_STEPS[1]) return 1;
  if (count < HEAT_STEPS[2]) return 2;
  if (count < HEAT_STEPS[3]) return 3;
  return 4;
}

/**
 * Calendar for the heat-map: `weeks` full weeks Monday→Sunday ending with the current one.
 * Days after today are `null`.
 */
export function calendarWeeks(
  byDay: Map<string, number>,
  now: Date,
  weeks: number,
): (DayCount | null)[][] {
  const today = studyDayKey(now);
  const [y, m, d] = today.split('-').map(Number);
  const weekday = (new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1)).getUTCDay() + 6) % 7; // Monday = 0
  const start = addDaysKey(today, -weekday - (weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => {
      const key = addDaysKey(start, w * 7 + i);
      return key > today ? null : { key, count: byDay.get(key) ?? 0 };
    }),
  );
}

/** Total study time in minutes over the period (from per-answer durations). */
export function studyMinutes(logs: Pick<RevlogRow, 'durationMs'>[]): number {
  return Math.round(logs.reduce((s, l) => s + (l.durationMs || 0), 0) / 60000);
}
