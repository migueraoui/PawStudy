/**
 * Who gets today's revision reminder, and what it says. Pure functions
 * (no Firebase), used by scripts/send-reminders.ts and tests/unit/reminder.test.ts.
 */

/** Same 4 am day rollover as the app (src/lib/date.ts). */
export const ROLLOVER_HOUR = 4;
/** A run this many minutes before the reminder hour may already send it (scheduled runs drift). */
export const EARLY_MINUTES = 15;

export interface ReminderDevice {
  tz?: string;
  hour?: number;
  enabled?: boolean;
  /** study day (YYYY-MM-DD) of the last reminder sent to this phone */
  lastSent?: string;
}

export interface ReminderUser {
  profile?: { name?: string | null; lastStudyDay?: string | null; streak?: number } | null;
  settings?: { maxReviewsPerDay?: number } | null;
  progress?: {
    state?: number;
    due?: string;
    suspended?: boolean;
    orphaned?: boolean;
  }[];
}

export interface Reminder {
  title: string;
  body: string;
  url: string;
  tag: string;
}

const DEFAULT_TZ = 'Africa/Algiers';

/** Wall clock of `now` in `tz`. */
export function localParts(now: Date, tz: string): { day: string; hour: number; minute: number } {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
  } catch {
    return localParts(now, DEFAULT_TZ);
  }
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return {
    day: `${get('year')}-${get('month')}-${get('day')}`,
    hour: Number(get('hour')) % 24,
    minute: Number(get('minute')),
  };
}

const minusOneDay = (day: string) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

/** Study day (YYYY-MM-DD) of `now` on a phone in `tz`. */
export function studyDay(now: Date, tz: string): string {
  const { day, hour } = localParts(now, tz);
  return hour < ROLLOVER_HOUR ? minusOneDay(day) : day;
}

/** Time left until the next 4 am in `tz` (the app counts cards due before then). */
export function msUntilRollover(now: Date, tz: string): number {
  const { hour, minute } = localParts(now, tz);
  const hours = (ROLLOVER_HOUR - hour + 24) % 24 || 24;
  return hours * 3_600_000 - minute * 60_000;
}

/** Is it reminder time on this phone, and has today's reminder not gone yet? */
export function isDue(device: ReminderDevice, now: Date): boolean {
  if (device.enabled === false) return false;
  const tz = device.tz || DEFAULT_TZ;
  const { hour, minute } = localParts(now, tz);
  if (hour < ROLLOVER_HOUR) return false; // never at night
  const target = (device.hour ?? 19) * 60 - EARLY_MINUTES;
  if (hour * 60 + minute < target) return false;
  return device.lastSent !== studyDay(now, tz);
}

/** Cards to review before the end of today's study day (capped like the app). */
export function dueReviews(user: ReminderUser, now: Date, tz: string): number {
  const until = now.getTime() + msUntilRollover(now, tz);
  let n = 0;
  for (const p of user.progress ?? []) {
    if (!p || p.state === 0 || p.state === undefined || p.suspended || p.orphaned) continue;
    const due = p.due ? Date.parse(p.due) : NaN;
    if (Number.isFinite(due) && due <= until) n++;
  }
  const cap = user.settings?.maxReviewsPerDay;
  return typeof cap === 'number' && cap >= 0 ? Math.min(n, cap) : n;
}

/** Today's notification, or null when there is nothing worth a reminder. */
export function buildReminder(user: ReminderUser, now: Date, tz: string): Reminder | null {
  const today = studyDay(now, tz);
  const studied = user.profile?.lastStudyDay === today;
  const due = dueReviews(user, now, tz);
  if (studied && due === 0) return null;

  const name = (user.profile?.name ?? '').trim().split(/\s+/)[0] ?? '';
  const who = name ? `${name}, ` : '';
  const streak = user.profile?.streak ?? 0;
  const title =
    due > 0
      ? `${who}${due} carte${due > 1 ? 's' : ''} à réviser 🐾`
      : `${who}c’est l’heure de réviser 🐾`;
  let body: string;
  if (!studied && streak > 1) body = `Garde ta série de ${streak} jours : Dr. Paw t’attend !`;
  else if (due > 0) body = 'Dr. Paw t’attend pour ta séance du jour.';
  else body = 'Dr. Paw t’a préparé de nouvelles cartes.';
  return {
    title: title.charAt(0).toUpperCase() + title.slice(1),
    body,
    url: '#/study',
    tag: 'pawstudy-daily',
  };
}
