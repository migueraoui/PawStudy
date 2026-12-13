import { useLiveQuery } from 'dexie-react-hooks';
import { State } from 'ts-fsrs';
import { useSettings } from '../../app/settingsContext';
import { deckItems } from '../../content/items';
import type { DeckFile } from '../../content/types';
import { useDeck } from '../../content/useContent';
import { db } from '../../db/db';
import type { ProgressRow, RevlogRow } from '../../db/types';
import { studyDayEnd, studyDayStart } from '../../lib/date';
import { buildQueues, queueCounts } from '../../srs/queue';
import { isMastered } from '../gamification/engine';

export interface DeckCounts {
  new: number;
  learning: number;
  review: number;
  total: number;
  seen: number;
  /** items of the deck studied at least once (the boss appears when it reaches total) */
  discovered: number;
  /** QCM items: the boss fight's questions */
  qcm: number;
  mature: number;
  doneToday: number;
  deck: DeckFile;
}

interface Limits {
  newPerDay: number;
  maxReviewsPerDay: number;
}

/** Today's queue sizes for one deck, from its progress rows and today's study logs. */
export function computeDeckCounts(
  deck: DeckFile,
  rows: ProgressRow[],
  today: RevlogRow[],
  limits: Limits,
  now: Date,
): DeckCounts {
  const newDone = today.filter((r) => r.state === State.New).length;
  const revDone = today.filter((r) => r.state === State.Review).length;
  const items = deckItems(deck);
  const progress = new Map(rows.map((r) => [r.itemId, r]));
  const q = buildQueues({
    items,
    progress,
    now,
    dayEnd: studyDayEnd(now),
    newLeft: Math.max(0, limits.newPerDay - newDone),
    reviewLeft: Math.max(0, limits.maxReviewsPerDay - revDone),
  });
  return {
    ...queueCounts(q),
    total: items.length,
    seen: rows.filter((r) => r.state !== State.New).length,
    discovered: items.filter((i) => (progress.get(i.itemId)?.state ?? State.New) !== State.New)
      .length,
    qcm: items.filter((i) => i.card.type === 'qcm').length,
    mature: rows.filter(isMastered).length,
    doneToday: today.length,
    deck,
  };
}

/** Study-mode logs since the start of today's study day. */
export async function todaysStudyLogs(now: Date): Promise<RevlogRow[]> {
  const rows = await db.revlog.where('review').aboveOrEqual(studyDayStart(now)).toArray();
  return rows.filter((r) => r.mode === 'study');
}

/** Today's due counts for a deck (same queue logic as the review screen). Live-updates. */
export function useDueCounts(deckId: string) {
  const { settings } = useSettings();
  const deck = useDeck(deckId);

  return useLiveQuery(async () => {
    if (!deck) return null;
    const now = new Date();
    const rows = await db.progress.where('deckId').equals(deckId).toArray();
    const today = (await todaysStudyLogs(now)).filter((r) => r.deckId === deckId);
    return computeDeckCounts(deck, rows, today, settings, now);
  }, [deck, deckId, settings.newPerDay, settings.maxReviewsPerDay]);
}
