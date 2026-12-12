import { describe, expect, it } from 'vitest';
import {
  buildReminder,
  dueReviews,
  isDue,
  msUntilRollover,
  studyDay,
} from '../../scripts/reminder-core.ts';

const TZ = 'Africa/Algiers'; // UTC+1, no daylight saving
const at = (iso: string) => new Date(iso);

describe('daily reminder', () => {
  it('uses the 4 am study day of the phone', () => {
    expect(studyDay(at('2026-12-12T17:50:00Z'), TZ)).toBe('2026-12-12');
    // 02:30 in Algiers still belongs to the day before
    expect(studyDay(at('2026-12-13T01:30:00Z'), TZ)).toBe('2026-12-12');
    expect(studyDay(at('2026-12-13T03:30:00Z'), TZ)).toBe('2026-12-13');
  });

  it('counts the time left until 4 am', () => {
    // 19:00 local → 9 h to go
    expect(msUntilRollover(at('2026-12-12T18:00:00Z'), TZ)).toBe(9 * 3_600_000);
  });

  it('is due from a quarter before the hour, once a day', () => {
    const device = { tz: TZ, hour: 19 };
    expect(isDue(device, at('2026-12-12T17:30:00Z'))).toBe(false); // 18:30
    expect(isDue(device, at('2026-12-12T17:50:00Z'))).toBe(true); // 18:50
    expect(isDue(device, at('2026-12-12T21:10:00Z'))).toBe(true); // 22:10, run was late
    expect(isDue({ ...device, lastSent: '2026-12-12' }, at('2026-12-12T18:50:00Z'))).toBe(false);
    expect(isDue({ ...device, enabled: false }, at('2026-12-12T18:50:00Z'))).toBe(false);
    expect(isDue(device, at('2026-12-13T01:00:00Z'))).toBe(false); // 2 am: never at night
  });

  const now = at('2026-12-12T18:00:00Z');
  const card = (due: string, extra: object = {}) => ({ state: 2, due, ...extra });

  it('counts cards due before tonight, skipping new, suspended and removed ones', () => {
    const user = {
      progress: [
        card('2026-12-10T08:00:00Z'),
        card('2026-12-12T23:00:00Z'), // later tonight
        card('2026-12-14T08:00:00Z'), // not yet
        card('2026-12-10T08:00:00Z', { suspended: true }),
        card('2026-12-10T08:00:00Z', { orphaned: true }),
        { state: 0, due: '2026-12-10T08:00:00Z' },
      ],
    };
    expect(dueReviews(user, now, TZ)).toBe(2);
    expect(dueReviews({ ...user, settings: { maxReviewsPerDay: 1 } }, now, TZ)).toBe(1);
  });

  it('says how many cards wait, with her first name', () => {
    const r = buildReminder(
      {
        profile: { name: 'Ilhem B', lastStudyDay: '2026-12-11', streak: 0 },
        progress: [card('2026-12-10T08:00:00Z'), card('2026-12-11T08:00:00Z')],
      },
      now,
      TZ,
    );
    expect(r?.title).toBe('Ilhem, 2 cartes à réviser 🐾');
    expect(r?.url).toBe('#/study');
  });

  it('reminds of the streak, and stays quiet once everything is done', () => {
    const streak = buildReminder({ profile: { lastStudyDay: '2026-12-11', streak: 5 } }, now, TZ);
    expect(streak?.title).toBe('C’est l’heure de réviser 🐾');
    expect(streak?.body).toContain('5 jours');
    expect(buildReminder({ profile: { lastStudyDay: '2026-12-12' } }, now, TZ)).toBeNull();
  });
});
