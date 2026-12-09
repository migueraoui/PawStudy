import { describe, expect, it } from 'vitest';
import { Rating } from 'ts-fsrs';
import { DEFAULT_PROFILE } from '../../src/db/defaults';
import {
  applyDailyBonus,
  applyReview,
  displayedStreak,
  levelForXp,
  levelProgress,
} from '../../src/features/gamification/engine';

const at = (day: string, h = 12) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y!, m! - 1, d!, h);
};
const review = (
  p = DEFAULT_PROFILE,
  day = '2026-01-10',
  rating = Rating.Good,
  mode: 'study' | 'cram' = 'study',
  run = 1,
) => applyReview(p, { rating: rating as 3, mode, now: at(day), dayKey: day, run });

describe('XP & levels', () => {
  it('gives XP per rating and less in cram mode', () => {
    expect(review().xp).toBe(10);
    expect(review(undefined, undefined, Rating.Easy).xp).toBe(12);
    expect(review(undefined, undefined, Rating.Good, 'cram').xp).toBe(2);
  });

  it('maps XP to the 7 career levels', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(150)).toBe(2);
    expect(levelForXp(7500)).toBe(7);
    expect(levelProgress(325).ratio).toBeCloseTo(0.5);
  });

  it('reports a level-up', () => {
    const p = { ...DEFAULT_PROFILE, xp: 145 };
    expect(review(p).levelUp).toBe(2);
  });
});

describe('streak', () => {
  it('starts, continues on consecutive days, and resets after a gap', () => {
    const d1 = review(DEFAULT_PROFILE, '2026-01-10').profile;
    expect(d1.streak).toBe(1);
    const sameDay = review(d1, '2026-01-10').profile;
    expect(sameDay.streak).toBe(1);
    const d2 = review(d1, '2026-01-11').profile;
    expect(d2.streak).toBe(2);
    const gap = review(d2, '2026-01-14').profile;
    expect(gap.streak).toBe(1);
  });

  it('earns a streak freeze every 7 days and uses it for a missed day', () => {
    let p = DEFAULT_PROFILE;
    for (let i = 0; i < 7; i++) p = review(p, `2026-01-${String(10 + i).padStart(2, '0')}`).profile;
    expect(p.streak).toBe(7);
    expect(p.freezeTokens).toBe(1);
    const out = review(p, '2026-01-18'); // 17th missed
    expect(out.freezeUsed).toBe(1);
    expect(out.profile.streak).toBe(8);
    expect(displayedStreak(out.profile, '2026-01-19')).toBe(8);
  });

  it('cram mode never touches the streak', () => {
    expect(review(DEFAULT_PROFILE, '2026-01-10', Rating.Good, 'cram').profile.streak).toBe(0);
  });
});

describe('achievements & bonus', () => {
  it('unlocks the first card once', () => {
    const first = review();
    expect(first.unlocked).toContain('first-card');
    expect(review(first.profile).unlocked).not.toContain('first-card');
  });

  it('gives the daily bonus once per day', () => {
    const a = applyDailyBonus(DEFAULT_PROFILE, '2026-01-10');
    expect(a.xp).toBe(50);
    expect(applyDailyBonus(a.profile, '2026-01-10').xp).toBe(0);
  });
});
