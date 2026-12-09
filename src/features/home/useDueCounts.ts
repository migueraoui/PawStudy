import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { State } from 'ts-fsrs';
import { useSettings } from '../../app/settingsContext';
import { deckItems } from '../../content/items';
import { loadDeck } from '../../content/loader';
import type { DeckFile } from '../../content/types';
import { db } from '../../db/db';
import { studyDayEnd, studyDayStart } from '../../lib/date';
import { buildQueues, queueCounts } from '../../srs/queue';
import { isMastered } from '../gamification/engine';

/** Today's due counts for a deck (same queue logic as the review screen). Live-updates. */
export function useDueCounts(deckId: string) {
  const { settings } = useSettings();
  const [deck, setDeck] = useState<DeckFile | null>(null);
  useEffect(() => {
    void loadDeck(deckId).then(setDeck);
  }, [deckId]);

  return useLiveQuery(async () => {
    if (!deck) return null;
    const now = new Date();
    const rows = await db.progress.where('deckId').equals(deckId).toArray();
    const today = (
      await db.revlog.where('review').aboveOrEqual(studyDayStart(now)).toArray()
    ).filter((r) => r.mode === 'study' && r.deckId === deckId);
    const newDone = today.filter((r) => r.state === State.New).length;
    const revDone = today.filter((r) => r.state === State.Review).length;
    const items = deckItems(deck);
    const q = buildQueues({
      items,
      progress: new Map(rows.map((r) => [r.itemId, r])),
      now,
      dayEnd: studyDayEnd(now),
      newLeft: Math.max(0, settings.newPerDay - newDone),
      reviewLeft: Math.max(0, settings.maxReviewsPerDay - revDone),
    });
    const counts = queueCounts(q);
    const seen = rows.filter((r) => r.state !== State.New).length;
    const mature = rows.filter(isMastered).length;
    return { ...counts, total: items.length, seen, mature, doneToday: today.length, deck };
  }, [deck, deckId, settings.newPerDay, settings.maxReviewsPerDay]);
}
