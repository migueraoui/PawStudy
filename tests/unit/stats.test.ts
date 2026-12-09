import { Rating, State } from 'ts-fsrs';
import { describe, expect, it } from 'vitest';
import { deckAchievements } from '../../src/features/gamification/engine';
import {
  bucketOf,
  calendarWeeks,
  forecast,
  heatLevel,
  reviewsByDay,
  sectionProgress,
  stateCounts,
  trueRetention,
} from '../../src/features/stats/statsData';

// Wednesday 9 Dec 2026, 10:00 local
const now = new Date(2026, 11, 9, 10, 0);
const at = (day: number, hour = 10) => new Date(2026, 11, day, hour, 0);

describe('stats data', () => {
  it('counts reviews per study day with the 4 am rollover', () => {
    const logs = [{ review: at(9) }, { review: at(9, 2) }, { review: at(8) }, { review: at(1) }];
    const days = reviewsByDay(logs, now, 7);
    expect(days).toHaveLength(7);
    expect(days.at(-1)).toEqual({ key: '2026-12-09', count: 1 });
    // 2 am on the 9th belongs to the 8th
    expect(days.at(-2)).toEqual({ key: '2026-12-08', count: 2 });
    expect(days.reduce((s, d) => s + d.count, 0)).toBe(3);
  });

  it('computes true retention on review-state study answers only', () => {
    const base = { review: at(9), mode: 'study' as const, state: State.Review };
    const logs = [
      { ...base, rating: Rating.Good },
      { ...base, rating: Rating.Hard },
      { ...base, rating: Rating.Again },
      { ...base, rating: Rating.Easy },
      { ...base, state: State.New, rating: Rating.Again },
      { ...base, mode: 'cram' as const, rating: Rating.Again },
    ];
    expect(trueRetention(logs, now, 30)).toEqual({ rate: 0.75, n: 4 });
    expect(trueRetention([], now, 30)).toEqual({ rate: null, n: 0 });
  });

  it('forecasts due items, folding overdue into today', () => {
    const row = { state: State.Review, suspended: false, orphaned: false };
    const rows = [
      { ...row, due: at(1) },
      { ...row, due: at(9, 20) },
      { ...row, due: at(11) },
      { ...row, due: at(11), state: State.New },
      { ...row, due: at(30) },
    ];
    const f = forecast(rows, now, 14);
    expect(f[0]?.count).toBe(2);
    expect(f[2]?.count).toBe(1);
    expect(f.reduce((s, d) => s + d.count, 0)).toBe(3);
  });

  it('buckets states and section progress', () => {
    const progress = new Map([
      ['a', { state: State.Review, stability: 30 }],
      ['b', { state: State.Review, stability: 5 }],
      ['c', { state: State.Learning, stability: 1 }],
    ]);
    expect(bucketOf(progress.get('a'))).toBe('mastered');
    expect(stateCounts(['a', 'b', 'c', 'd'], progress)).toEqual({
      new: 1,
      learning: 1,
      relearning: 0,
      review: 1,
      mastered: 1,
    });
    const items = [
      { itemId: 'a', section: 's1' },
      { itemId: 'b', section: 's1' },
      { itemId: 'd', section: 's2' },
    ];
    expect(sectionProgress([{ id: 's1' }, { id: 's2' }], items, progress)).toEqual([
      { id: 's1', total: 2, seen: 2, mastered: 1 },
      { id: 's2', total: 1, seen: 0, mastered: 0 },
    ]);
  });

  it('lays out the calendar Monday→Sunday, ending this week', () => {
    const weeks = calendarWeeks(new Map([['2026-12-09', 12]]), now, 3);
    expect(weeks).toHaveLength(3);
    const last = weeks[2] ?? [];
    expect(last[0]?.key).toBe('2026-12-07'); // Monday
    expect(last[2]).toEqual({ key: '2026-12-09', count: 12 });
    expect(last[3]).toBeNull();
    expect(heatLevel(0)).toBe(0);
    expect(heatLevel(1)).toBe(1);
    expect(heatLevel(12)).toBe(2);
    expect(heatLevel(99)).toBe(4);
  });
});

describe('deck achievements', () => {
  const items = [
    { itemId: 'a', section: 's1' },
    { itemId: 'b', section: 's2' },
  ];
  it('unlocks deck-seen and section-mastered', () => {
    expect(deckAchievements(items, () => undefined)).toEqual([]);
    const seen = new Map([
      ['a', { state: State.Review, stability: 30 }],
      ['b', { state: State.Learning, stability: 1 }],
    ]);
    expect(deckAchievements(items, (id) => seen.get(id))).toEqual([
      'deck-seen',
      'section-mastered',
    ]);
    const partial = new Map([['a', { state: State.Review, stability: 3 }]]);
    expect(deckAchievements(items, (id) => partial.get(id))).toEqual([]);
  });
});
