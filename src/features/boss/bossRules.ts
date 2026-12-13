import { State } from 'ts-fsrs';
import type { ReviewItem } from '../../content/types';
import type { ProfileRow, ProgressRow } from '../../db/types';
import type { AchievementId } from '../gamification/engine';

/*
 * « Boss de fin de cours »: once every card of a course has been studied, a boss
 * guards it. The fight reuses the course's own QCM (nothing is invented) and is a
 * game on the side: it never changes XP, streaks, levels or the review schedule.
 */

/** A course needs this many QCM to have a boss. */
export const BOSS_MIN_QCM = 5;
/** Questions drawn for one fight. */
export const BOSS_MAX_QUESTIONS = 10;
/** Dr. Paw's hearts: three wrong answers and the boss wins. */
export const BOSS_HEARTS = 3;
/** Every third right answer in a row is a critical hit (double damage). */
export const COMBO_FOR_CRIT = 3;

/** The boss of a course appears once all its cards have been studied at least once. */
export function bossUnlocked(c: { discovered: number; total: number; qcm: number }): boolean {
  return c.qcm >= BOSS_MIN_QCM && c.total > 0 && c.discovered >= c.total;
}

/** Boss health: the fight is always decided before the questions run out (hp + hearts − 1 ≤ n). */
export function bossHp(questions: number): number {
  return Math.max(1, Math.min(7, questions - (BOSS_HEARTS - 1)));
}

/**
 * The fight's questions: the course's QCM, favouring the ones she finds hard
 * (lapses, relearning, high difficulty) — « le boss connaît tes points faibles ».
 */
export function pickBossQuestions(
  items: readonly ReviewItem[],
  progressOf: (itemId: string) => ProgressRow | undefined,
  random: () => number = Math.random,
  count = BOSS_MAX_QUESTIONS,
): ReviewItem[] {
  const weighted = items
    .filter((i) => i.card.type === 'qcm')
    .map((item) => {
      const p = progressOf(item.itemId);
      const weight =
        1 +
        2 * Math.min(3, p?.lapses ?? 0) +
        (p && (p.state === State.Relearning || p.state === State.Learning) ? 2 : 0) +
        ((p?.difficulty ?? 0) >= 7 ? 1 : 0);
      // weighted sampling without replacement (Efraimidis–Spirakis)
      return { item, key: Math.pow(Math.max(random(), 1e-9), 1 / weight) };
    })
    .sort((a, b) => b.key - a.key)
    .slice(0, count)
    .map((w) => w.item);
  // the chosen ones come in a random order (not hardest first)
  for (let i = weighted.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [weighted[i], weighted[j]] = [weighted[j] as ReviewItem, weighted[i] as ReviewItem];
  }
  return weighted;
}

export interface Battle {
  questions: number;
  maxHp: number;
  hp: number;
  hearts: number;
  /** right answers in a row */
  combo: number;
  /** questions answered */
  answered: number;
  right: number;
}

export type Outcome = 'fighting' | 'won' | 'lost';

export function startBattle(questions: number): Battle {
  const hp = bossHp(questions);
  return { questions, maxHp: hp, hp, hearts: BOSS_HEARTS, combo: 0, answered: 0, right: 0 };
}

export interface Turn {
  battle: Battle;
  /** damage dealt to the boss (0 on a wrong answer) */
  damage: number;
  crit: boolean;
  outcome: Outcome;
}

/** Apply one answer (pure). */
export function playTurn(before: Battle, correct: boolean): Turn {
  const b: Battle = { ...before, answered: before.answered + 1 };
  let damage = 0;
  let crit = false;
  if (correct) {
    b.combo += 1;
    b.right += 1;
    crit = b.combo % COMBO_FOR_CRIT === 0;
    damage = Math.min(b.hp, crit ? 2 : 1);
    b.hp -= damage;
  } else {
    b.combo = 0;
    b.hearts -= 1;
  }
  return { battle: b, damage, crit, outcome: outcomeOf(b) };
}

export function outcomeOf(b: Battle): Outcome {
  if (b.hp <= 0) return 'won';
  if (b.hearts <= 0 || b.answered >= b.questions) return 'lost';
  return 'fighting';
}

/** Stars of a won fight: the hearts Dr. Paw still has. */
export function starsFor(b: Battle): 1 | 2 | 3 {
  return Math.max(1, Math.min(3, b.hearts)) as 1 | 2 | 3;
}

/*
 * Results are kept in the profile's achievement map (`boss:<deckId>:<stars>` →
 * date). The cloud sync already merges that map as a union on every app version,
 * so a result is never lost, even when an older copy of the app syncs.
 */
const PREFIX = 'boss:';
const recordKey = (deckId: string, stars: number) => `${PREFIX}${deckId}:${stars}`;

/** Best result for a course: 0 = never beaten, else 1–3 stars. */
export function bossStars(achievements: Record<string, string>, deckId: string): 0 | 1 | 2 | 3 {
  for (const s of [3, 2, 1] as const) if (achievements[recordKey(deckId, s)]) return s;
  return 0;
}

/** Courses whose boss has been beaten at least once. */
export function bossesBeaten(achievements: Record<string, string>): number {
  const decks = new Set<string>();
  for (const key of Object.keys(achievements)) {
    if (!key.startsWith(PREFIX)) continue;
    decks.add(key.slice(PREFIX.length, key.lastIndexOf(':')));
  }
  return decks.size;
}

export interface WinResult {
  profile: ProfileRow;
  /** better than the previous best for this course (or a first win) */
  record: boolean;
  firstWin: boolean;
  unlocked: AchievementId[];
}

/** Save a victory (pure). Only the achievement map changes: XP, streak and level stay as they are. */
export function recordBossWin(
  before: ProfileRow,
  deckId: string,
  stars: 1 | 2 | 3,
  now: Date,
): WinResult {
  const best = bossStars(before.achievements, deckId);
  const achievements = { ...before.achievements };
  const when = now.toISOString();
  const key = recordKey(deckId, stars);
  if (!achievements[key]) achievements[key] = when;
  const unlocked: AchievementId[] = [];
  const unlock = (id: AchievementId, cond: boolean) => {
    if (cond && !achievements[id]) {
      achievements[id] = when;
      unlocked.push(id);
    }
  };
  unlock('boss-first', true);
  unlock('boss-perfect', stars === 3);
  return {
    profile: { ...before, achievements },
    record: stars > best,
    firstWin: best === 0,
    unlocked,
  };
}

/** Number of boss colours (BossMonster's palette has exactly this many). */
export const BOSS_COLORS = 8;

/** Same boss for a course every time: a name and a colour picked from its id. */
export function bossLook(deckId: string, names: number, colors: number) {
  let h = 0x811c9dc5;
  for (let i = 0; i < deckId.length; i++) {
    h ^= deckId.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return { name: h % names, color: Math.floor(h / names) % colors };
}
