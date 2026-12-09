import { State } from 'ts-fsrs';
import type { ReviewItem } from '../content/types';
import type { ProgressRow } from '../db/types';

export interface QueueInput {
  items: ReviewItem[];
  progress: ReadonlyMap<string, ProgressRow>;
  now: Date;
  /** end of the current study day (4 am rollover) */
  dayEnd: Date;
  newLeft: number;
  reviewLeft: number;
  /** show learning cards up to this many minutes early when nothing else is left (Anki: 20) */
  learnAheadMinutes?: number;
}

export interface Queues {
  learningDue: ReviewItem[];
  learningLater: { item: ReviewItem; due: Date }[];
  reviews: ReviewItem[];
  news: ReviewItem[];
}

export type NextPick =
  | { kind: 'item'; item: ReviewItem; queue: 'learning' | 'review' | 'new' }
  | { kind: 'wait'; until: Date; item: ReviewItem }
  | { kind: 'done' };

const isLearning = (s: State) => s === State.Learning || s === State.Relearning;

/** Sort items into Anki-like queues for today. Pure function, recomputed after every answer. */
export function buildQueues(input: QueueInput): Queues {
  const { items, progress, now, dayEnd } = input;
  const learningDue: { item: ReviewItem; due: Date }[] = [];
  const learningLater: { item: ReviewItem; due: Date }[] = [];
  const reviews: { item: ReviewItem; due: Date }[] = [];
  const news: ReviewItem[] = [];

  for (const item of items) {
    const p = progress.get(item.itemId);
    if (!p || p.state === State.New) {
      if (!p?.suspended) news.push(item);
      continue;
    }
    if (p.suspended) continue;
    const due = new Date(p.due);
    if (isLearning(p.state)) {
      if (due <= now) learningDue.push({ item, due });
      else if (due < dayEnd) learningLater.push({ item, due });
    } else if (p.state === State.Review && due < dayEnd) {
      reviews.push({ item, due });
    }
  }

  learningDue.sort((a, b) => a.due.getTime() - b.due.getTime());
  learningLater.sort((a, b) => a.due.getTime() - b.due.getTime());
  reviews.sort((a, b) => a.due.getTime() - b.due.getTime());
  news.sort((a, b) => a.order - b.order);

  return {
    learningDue: learningDue.map((x) => x.item),
    learningLater,
    reviews: reviews.slice(0, Math.max(0, input.reviewLeft)).map((x) => x.item),
    news: news.slice(0, Math.max(0, input.newLeft)),
  };
}

/**
 * Choose the next item. Learning cards due now come first; then reviews and
 * new cards are interleaved (about 1 new for every 4 reviews); then learning
 * cards due within the learn-ahead window. `served` = answers given this session.
 */
export function pickNext(q: Queues, served: number, now: Date, learnAheadMinutes = 20): NextPick {
  const first = q.learningDue[0];
  if (first) return { kind: 'item', item: first, queue: 'learning' };

  const review = q.reviews[0];
  const fresh = q.news[0];
  if (review && fresh) {
    return served % 5 === 4
      ? { kind: 'item', item: fresh, queue: 'new' }
      : { kind: 'item', item: review, queue: 'review' };
  }
  if (review) return { kind: 'item', item: review, queue: 'review' };
  if (fresh) return { kind: 'item', item: fresh, queue: 'new' };

  const later = q.learningLater[0];
  if (later) {
    if (later.due.getTime() - now.getTime() <= learnAheadMinutes * 60_000) {
      return { kind: 'item', item: later.item, queue: 'learning' };
    }
    return { kind: 'wait', until: later.due, item: later.item };
  }
  return { kind: 'done' };
}

export function queueCounts(q: Queues) {
  return {
    new: q.news.length,
    learning: q.learningDue.length + q.learningLater.length,
    review: q.reviews.length,
  };
}
