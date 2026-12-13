import { daysBetween } from '../../lib/date';
import type { MascotState } from '../../mascot/DrPaw';

/**
 * Dr. Paw's mood on the home screen, from what the student did today. It only
 * reads her progress (nothing is stored in the profile): he is happier as she
 * studies, and a little bored when she has not come for a while.
 */
export type Mood = 'proud' | 'happy' | 'relaxed' | 'eager' | 'bored' | 'sleepy' | 'curious';

export const MOOD_HEARTS = 5;
/** reviews in a day for the 4th heart */
export const BUSY_DAY = 20;

export interface MoodInput {
  now: Date;
  todayKey: string;
  lastStudyDay: string | null;
  totalReviews: number;
  /** study-mode reviews since this morning's rollover */
  reviewsToday: number;
  /** cards already seen that are due today, every course together (new cards not counted) */
  dueSeen: number;
  /** day on which a study queue was last finished (the daily bonus) */
  bonusDay: string | null;
}

export interface MoodResult {
  mood: Mood;
  /** 1–5 */
  hearts: number;
}

export function computeMood(i: MoodInput): MoodResult {
  const studiedToday = i.reviewsToday > 0 || i.lastStudyDay === i.todayKey;
  if (studiedToday) {
    if (i.bonusDay === i.todayKey || i.dueSeen === 0) return { mood: 'proud', hearts: 5 };
    return { mood: 'happy', hearts: i.reviewsToday >= BUSY_DAY ? 4 : 3 };
  }
  if (i.totalReviews === 0 && !i.lastStudyDay) return { mood: 'curious', hearts: 3 };
  const gap = i.lastStudyDay ? daysBetween(i.lastStudyDay, i.todayKey) : Infinity;
  const missing = gap <= 1 ? 2 : 1;
  const h = i.now.getHours();
  // between 11 pm and the 4 am rollover he would rather sleep
  if (h >= 23 || h < 4) return { mood: 'sleepy', hearts: missing };
  if (i.dueSeen === 0) return { mood: 'relaxed', hearts: 3 };
  return gap <= 1 ? { mood: 'eager', hearts: 2 } : { mood: 'bored', hearts: 1 };
}

/** Dr. Paw's face for each mood. */
export const MOOD_FACE: Record<Mood, MascotState> = {
  proud: 'streak',
  happy: 'good',
  relaxed: 'idle',
  eager: 'curious',
  bored: 'thinking',
  sleepy: 'sleep',
  curious: 'wink',
};

const SEEN_KEY = 'ps.mood';

/** Hearts shown on the last visit today, so new ones can pop in (null: none yet today). */
export function heartsSeenToday(todayKey: string): number | null {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (!raw) return null;
    const [day, n] = raw.split(':');
    return day === todayKey && n !== undefined && /^\d$/.test(n) ? Number(n) : null;
  } catch {
    return null;
  }
}

export function rememberHearts(todayKey: string, hearts: number) {
  try {
    localStorage.setItem(SEEN_KEY, `${todayKey}:${hearts}`);
  } catch {
    // private mode: the hearts just won't pop
  }
}
