import { describe, expect, it } from 'vitest';
import { computeMood, MOOD_FACE, type MoodInput } from '../../src/features/mood/mood';
import { t } from '../../src/i18n';

const base: MoodInput = {
  now: new Date(2026, 11, 13, 15),
  todayKey: '2026-12-13',
  lastStudyDay: '2026-12-12',
  totalReviews: 900,
  reviewsToday: 0,
  dueSeen: 25,
  bonusDay: '2026-12-12',
};
const mood = (patch: Partial<MoodInput>) => computeMood({ ...base, ...patch });

describe('Dr. Paw’s mood', () => {
  it('waits for her when she has not studied yet today (streak alive)', () => {
    expect(mood({})).toEqual({ mood: 'eager', hearts: 2 });
  });

  it('gets happier as she studies, proud when the day is done', () => {
    expect(mood({ reviewsToday: 5, lastStudyDay: '2026-12-13' })).toEqual({
      mood: 'happy',
      hearts: 3,
    });
    expect(mood({ reviewsToday: 20, lastStudyDay: '2026-12-13' }).hearts).toBe(4);
    expect(mood({ reviewsToday: 30, lastStudyDay: '2026-12-13', bonusDay: '2026-12-13' })).toEqual({
      mood: 'proud',
      hearts: 5,
    });
    expect(mood({ reviewsToday: 30, lastStudyDay: '2026-12-13', dueSeen: 0 }).mood).toBe('proud');
  });

  it('misses her after a few days away', () => {
    expect(mood({ lastStudyDay: '2026-12-09' })).toEqual({ mood: 'bored', hearts: 1 });
  });

  it('relaxes when nothing is due, sleeps late at night, is curious at the very start', () => {
    expect(mood({ dueSeen: 0 })).toEqual({ mood: 'relaxed', hearts: 3 });
    expect(mood({ now: new Date(2026, 11, 13, 23, 30) }).mood).toBe('sleepy');
    expect(mood({ now: new Date(2026, 11, 14, 2, 0) }).mood).toBe('sleepy');
    expect(mood({ lastStudyDay: null, totalReviews: 0 })).toEqual({ mood: 'curious', hearts: 3 });
  });

  it('studying late at night still counts', () => {
    expect(
      mood({ now: new Date(2026, 11, 13, 23, 30), reviewsToday: 3, lastStudyDay: '2026-12-13' })
        .mood,
    ).toBe('happy');
  });

  it('has a face, a name and words for every mood', () => {
    for (const m of Object.keys(MOOD_FACE) as (keyof typeof MOOD_FACE)[]) {
      expect(t.mood.names[m]).toBeTruthy();
      expect(t.mood.say[m]).toBeTruthy();
    }
  });
});
