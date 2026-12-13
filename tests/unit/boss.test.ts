import { describe, expect, it } from 'vitest';
import { State } from 'ts-fsrs';
import { mergeProfile } from '../../src/cloud/merge';
import { deckItems } from '../../src/content/items';
import { bundledIndex, loadDeck } from '../../src/content/loader';
import { DEFAULT_PROFILE } from '../../src/db/defaults';
import type { ProgressRow } from '../../src/db/types';
import {
  BOSS_COLORS,
  BOSS_HEARTS,
  BOSS_MAX_QUESTIONS,
  bossesBeaten,
  bossHp,
  bossLook,
  bossStars,
  bossUnlocked,
  pickBossQuestions,
  playTurn,
  recordBossWin,
  startBattle,
  starsFor,
  type Battle,
} from '../../src/features/boss/bossRules';
import { ACHIEVEMENTS } from '../../src/features/gamification/engine';
import { computeDeckCounts } from '../../src/features/home/useDueCounts';
import { t } from '../../src/i18n';

const play = (answers: boolean[], questions = 10) => {
  let b: Battle = startBattle(questions);
  const turns = [];
  for (const a of answers) {
    const turn = playTurn(b, a);
    turns.push(turn);
    b = turn.battle;
    if (turn.outcome !== 'fighting') break;
  }
  return { battle: b, turns, outcome: turns.at(-1)?.outcome ?? 'fighting' };
};

/** a seeded random, so the draws are repeatable */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

describe('boss unlock', () => {
  it('appears once every card of the course has been studied', () => {
    expect(bossUnlocked({ discovered: 39, total: 40, qcm: 22 })).toBe(false);
    expect(bossUnlocked({ discovered: 40, total: 40, qcm: 22 })).toBe(true);
    // a course without enough QCM has no boss
    expect(bossUnlocked({ discovered: 40, total: 40, qcm: 4 })).toBe(false);
  });

  it('counts the cards already studied before the update (retroactive)', async () => {
    const deckId = bundledIndex.modules[0]!.decks[0]!.id;
    const deck = await loadDeck(deckId);
    const items = deckItems(deck);
    const now = new Date(2026, 11, 13, 12);
    const rows: ProgressRow[] = items.map((i) => ({
      deckId,
      itemId: i.itemId,
      section: i.section,
      suspended: false,
      orphaned: false,
      due: new Date(2027, 0, 20),
      stability: 20,
      difficulty: 5,
      elapsed_days: 3,
      scheduled_days: 20,
      learning_steps: 0,
      reps: 3,
      lapses: 0,
      state: State.Review,
      last_review: new Date(2026, 11, 1),
    }));
    const limits = { newPerDay: 20, maxReviewsPerDay: 200 };
    const all = computeDeckCounts(deck, rows, [], limits, now);
    expect(all.discovered).toBe(items.length);
    expect(all.qcm).toBeGreaterThanOrEqual(5);
    expect(bossUnlocked(all)).toBe(true);
    const one = computeDeckCounts(deck, rows.slice(1), [], limits, now);
    expect(one.discovered).toBe(items.length - 1);
    expect(bossUnlocked(one)).toBe(false);
  });

  it('gives every course of the catalog enough QCM for a fight', async () => {
    for (const mod of bundledIndex.modules.filter((m) => !m.comingSoon)) {
      for (const d of mod.decks) {
        const items = deckItems(await loadDeck(d.id));
        expect(items.filter((i) => i.card.type === 'qcm').length, d.id).toBeGreaterThanOrEqual(5);
      }
    }
  });
});

describe('boss questions', () => {
  it('draws only the course’s own QCM, no duplicates, at most 10', async () => {
    const deck = await loadDeck(bundledIndex.modules[0]!.decks[0]!.id);
    const items = deckItems(deck);
    const picked = pickBossQuestions(items, () => undefined, seeded(7));
    expect(picked.length).toBe(
      Math.min(BOSS_MAX_QUESTIONS, items.filter((i) => i.card.type === 'qcm').length),
    );
    expect(new Set(picked.map((i) => i.itemId)).size).toBe(picked.length);
    for (const p of picked) {
      expect(p.card.type).toBe('qcm');
      expect(items).toContain(p);
    }
  });

  it('favours the questions she finds hard', async () => {
    const deck = await loadDeck(bundledIndex.modules[0]!.decks[0]!.id);
    const qcm = deckItems(deck).filter((i) => i.card.type === 'qcm');
    const hard = new Set(qcm.slice(0, 5).map((i) => i.itemId));
    const progressOf = (id: string) =>
      (hard.has(id) ? { lapses: 3, state: State.Relearning, difficulty: 9 } : undefined) as
        ProgressRow | undefined;
    let hits = 0;
    const rnd = seeded(3);
    for (let run = 0; run < 200; run++)
      hits += pickBossQuestions(qcm, progressOf, rnd).filter((i) => hard.has(i.itemId)).length;
    // 5 hard questions out of the course: with no weighting they would be drawn ~ 5×10/n times
    const unweighted = (5 * 10 * 200) / qcm.length;
    expect(hits).toBeGreaterThan(unweighted * 1.5);
  });
});

describe('boss fight', () => {
  it('sizes the boss so the fight ends before the questions run out', () => {
    for (let n = 1; n <= 10; n++) {
      const hp = bossHp(n);
      expect(hp).toBeGreaterThanOrEqual(1);
      expect(hp).toBeLessThanOrEqual(7);
      // worst case: hearts − 1 mistakes and hp right answers fit in n questions
      if (n >= 3) expect(hp + BOSS_HEARTS - 1).toBeLessThanOrEqual(n);
    }
    expect(bossHp(10)).toBe(7);
  });

  it('hits, makes a critical every third right answer in a row, and wins with 3 stars', () => {
    const { turns, outcome, battle } = play(Array(10).fill(true));
    expect(turns.map((x) => x.damage)).toEqual([1, 1, 2, 1, 1, 1]);
    expect(turns.map((x) => x.crit)).toEqual([false, false, true, false, false, true]);
    expect(outcome).toBe('won');
    expect(battle.answered).toBe(6);
    expect(starsFor(battle)).toBe(3);
  });

  it('loses a heart on each mistake and breaks the combo', () => {
    const { turns, battle, outcome } = play([true, true, false, true, true, true]);
    expect(turns[2]!.battle.hearts).toBe(2);
    expect(turns[2]!.battle.combo).toBe(0);
    // combo starts again: the 3rd right answer after the mistake is the critical one
    expect(turns.map((x) => x.crit)).toEqual([false, false, false, false, false, true]);
    expect(outcome).toBe('fighting');
    expect(battle.hp).toBe(7 - 1 - 1 - 1 - 1 - 2);
  });

  it('lets the boss win after three mistakes', () => {
    const { outcome, battle } = play([false, true, false, false, true]);
    expect(outcome).toBe('lost');
    expect(battle.hearts).toBe(0);
    expect(battle.answered).toBe(4);
  });

  it('gives stars for the hearts left', () => {
    expect(starsFor(play([false, ...Array(9).fill(true)]).battle)).toBe(2);
    expect(starsFor(play([false, false, ...Array(8).fill(true)]).battle)).toBe(1);
  });
});

describe('boss results in the profile', () => {
  const her = {
    ...DEFAULT_PROFILE,
    xp: 2480,
    level: 4,
    streak: 12,
    bestStreak: 15,
    lastStudyDay: '2026-12-12',
    freezeTokens: 1,
    totalReviews: 912,
    bonusDay: '2026-12-12',
    name: 'Ilhem',
    achievements: {
      'first-review': '2026-10-01T10:00:00.000Z',
      'streak-7': '2026-11-02T09:00:00.000Z',
    },
  };
  const now = new Date('2026-12-13T15:00:00.000Z');

  it('never touches XP, level, streak or reviews', () => {
    const { profile } = recordBossWin(her, 'neuro.examen', 2, now);
    const { achievements: _a, ...rest } = profile;
    const { achievements: _b, ...before } = her;
    expect(rest).toEqual(before);
    // her own achievements are kept
    expect(profile.achievements).toMatchObject(her.achievements);
  });

  it('keeps the best result and unlocks the boss trophies once', () => {
    const first = recordBossWin(her, 'neuro.examen', 2, now);
    expect(first.firstWin).toBe(true);
    expect(first.record).toBe(true);
    expect(first.unlocked).toEqual(['boss-first']);
    expect(bossStars(first.profile.achievements, 'neuro.examen')).toBe(2);

    const worse = recordBossWin(first.profile, 'neuro.examen', 1, now);
    expect(worse.record).toBe(false);
    expect(worse.firstWin).toBe(false);
    expect(worse.unlocked).toEqual([]);
    expect(bossStars(worse.profile.achievements, 'neuro.examen')).toBe(2);

    const perfect = recordBossWin(worse.profile, 'neuro.examen', 3, now);
    expect(perfect.record).toBe(true);
    expect(perfect.unlocked).toEqual(['boss-perfect']);
    expect(bossStars(perfect.profile.achievements, 'neuro.examen')).toBe(3);
    expect(bossStars(perfect.profile.achievements, 'neuro.vestibulaire')).toBe(0);
    expect(bossesBeaten(perfect.profile.achievements)).toBe(1);
  });

  it('survives the cloud merge with a phone that never fought', () => {
    const won = recordBossWin(her, 'neuro.examen', 3, now).profile;
    const other = { ...her, xp: her.xp + 30, totalReviews: her.totalReviews + 3 };
    for (const merged of [mergeProfile(won, other), mergeProfile(other, won)]) {
      expect(bossStars(merged.achievements, 'neuro.examen')).toBe(3);
      expect(merged.achievements['boss-first']).toBeTruthy();
      expect(merged.xp).toBe(other.xp);
    }
  });

  it('does not count boss results as extra trophies', () => {
    const won = recordBossWin(her, 'neuro.examen', 3, now).profile;
    const trophies = ACHIEVEMENTS.filter((a) => won.achievements[a]);
    expect(trophies).toEqual(expect.arrayContaining(['boss-first', 'boss-perfect']));
    expect(Object.keys(won.achievements).filter((k) => k.startsWith('boss:'))).toEqual([
      'boss:neuro.examen:3',
    ]);
  });
});

describe('boss look', () => {
  it('always gives a course the same name and colour', () => {
    const a = bossLook('neuro.examen', t.boss.names.length, BOSS_COLORS);
    expect(bossLook('neuro.examen', t.boss.names.length, BOSS_COLORS)).toEqual(a);
    expect(a.name).toBeLessThan(t.boss.names.length);
    expect(a.color).toBeLessThan(BOSS_COLORS);
  });
});
