import { describe, expect, it } from 'vitest';
import { State } from 'ts-fsrs';
import { deckItems } from '../../src/content/items';
import type { DeckFile } from '../../src/content/types';
import { DEFAULT_SETTINGS } from '../../src/db/defaults';
import type { ProgressRow } from '../../src/db/types';
import { studyDayEnd, studyDayKey, studyDayStart } from '../../src/lib/date';
import { formatInterval } from '../../src/srs/format';
import { buildQueues, pickNext, queueCounts } from '../../src/srs/queue';
import { getScheduler, newCard, previewDue, Rating } from '../../src/srs/scheduler';

const deck: DeckFile = {
  schemaVersion: 1,
  id: 'd',
  title: 'D',
  sections: [{ id: 's', title: 'S' }],
  cards: [
    { id: 'a', type: 'basic', section: 's', tags: [], front: 'A?', back: 'A' },
    { id: 'b', type: 'cloze', section: 's', tags: [], text: '{{c1::x}} et {{c2::y}}' },
    {
      id: 'c',
      type: 'qcm',
      section: 's',
      tags: [],
      question: 'Q',
      options: ['1', '2'],
      answers: [0],
      explanation: '',
    },
  ],
};

describe('deckItems', () => {
  it('expands cloze cards into one item per deletion, keeping course order', () => {
    expect(deckItems(deck).map((i) => i.itemId)).toEqual(['a', 'b#c1', 'b#c2', 'c']);
  });
});

describe('study day (4 am rollover)', () => {
  it('counts 2 am as the previous day', () => {
    expect(studyDayKey(new Date(2026, 11, 10, 2, 0))).toBe('2026-12-09');
    expect(studyDayKey(new Date(2026, 11, 10, 5, 0))).toBe('2026-12-10');
  });
  it('spans 24 h from 4 am', () => {
    const now = new Date(2026, 11, 10, 13, 0);
    expect(studyDayStart(now).getHours()).toBe(4);
    expect(studyDayEnd(now).getTime() - studyDayStart(now).getTime()).toBe(86_400_000);
  });
});

describe('formatInterval', () => {
  const now = new Date(2026, 0, 1, 12);
  const plus = (ms: number) => new Date(now.getTime() + ms);
  it('formats in French units', () => {
    expect(formatInterval(now, plus(20_000))).toBe('< 1 min');
    expect(formatInterval(now, plus(6 * 60_000))).toBe('6 min');
    expect(formatInterval(now, plus(3 * 3_600_000))).toBe('3 h');
    expect(formatInterval(now, plus(4 * 86_400_000))).toBe('4 j');
    expect(formatInterval(now, plus(70 * 86_400_000))).toBe('2,3 mois');
  });
});

function row(itemId: string, state: State, due: Date): ProgressRow {
  return {
    ...newCard(due),
    itemId,
    deckId: 'd',
    section: 's',
    state,
    due,
    suspended: false,
    orphaned: false,
  };
}

describe('queue', () => {
  const now = new Date(2026, 0, 10, 12);
  const items = deckItems(deck);
  const base = { items, now, dayEnd: studyDayEnd(now), newLeft: 20, reviewLeft: 200 };

  it('serves due learning cards first, then reviews, then new', () => {
    const progress = new Map([
      ['a', row('a', State.Review, new Date(now.getTime() - 1000))],
      ['b#c1', row('b#c1', State.Learning, new Date(now.getTime() - 1000))],
    ]);
    const q = buildQueues({ ...base, progress });
    expect(queueCounts(q)).toEqual({ new: 2, learning: 1, review: 1 });
    const first = pickNext(q, 0, now);
    expect(first.kind === 'item' && first.item.itemId).toBe('b#c1');
  });

  it('respects the daily new-card limit', () => {
    const q = buildQueues({ ...base, progress: new Map(), newLeft: 1 });
    expect(q.news.map((i) => i.itemId)).toEqual(['a']);
  });

  it('waits for learning cards due later, but learns ahead within 20 minutes', () => {
    const soon = new Map([['a', row('a', State.Learning, new Date(now.getTime() + 5 * 60_000))]]);
    const later = new Map([['a', row('a', State.Learning, new Date(now.getTime() + 60 * 60_000))]]);
    const one = { ...base, items: items.slice(0, 1), newLeft: 0 };
    expect(pickNext(buildQueues({ ...one, progress: soon }), 0, now).kind).toBe('item');
    expect(pickNext(buildQueues({ ...one, progress: later }), 0, now).kind).toBe('wait');
  });

  it('is done when nothing is left today', () => {
    const progress = new Map([
      ['a', row('a', State.Review, new Date(now.getTime() + 5 * 86_400_000))],
    ]);
    expect(
      pickNext(buildQueues({ ...base, items: items.slice(0, 1), progress }), 0, now).kind,
    ).toBe('done');
  });
});

describe('scheduler (ts-fsrs)', () => {
  it('previews four increasing intervals for a new card with 1m/10m learning steps', () => {
    const now = new Date(2026, 0, 1, 12);
    const f = getScheduler(DEFAULT_SETTINGS);
    const due = previewDue(f, newCard(now), now);
    const mins = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy].map((r) =>
      Math.round((due[r as 1].getTime() - now.getTime()) / 60_000),
    );
    expect(mins[0]).toBe(1);
    expect(mins[2]).toBe(10);
    expect(mins[3]).toBeGreaterThanOrEqual(24 * 60);
    expect(mins[0]! <= mins[1]! && mins[1]! <= mins[2]! && mins[2]! < mins[3]!).toBe(true);
  });
});
