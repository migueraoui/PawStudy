import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { bundledIndex, loadDeck, readCatalog } from './loader';
import type { DeckFile, DeckIndex } from './types';

/** The module/deck list; switches to the Firestore copy as soon as it is downloaded. */
export function useCatalog(): DeckIndex {
  return useLiveQuery(readCatalog, [], bundledIndex) ?? bundledIndex;
}

/** A deck, reloaded when a new version of it is downloaded. null while loading. */
export function useDeck(deckId: string): DeckFile | null {
  const version = useLiveQuery(
    async () => (await db.content.get(deckId))?.hash ?? 'bundled',
    [deckId],
  );
  const [deck, setDeck] = useState<{ key: string; deck: DeckFile } | null>(null);
  const key = version === undefined ? null : `${deckId}@${version}`;
  useEffect(() => {
    if (!key) return;
    let live = true;
    loadDeck(deckId)
      .then((d) => live && setDeck({ key, deck: d }))
      .catch(() => live && setDeck(null));
    return () => {
      live = false;
    };
  }, [deckId, key]);
  // keep showing the previous version until the new one has loaded
  return deck && deck.key.startsWith(`${deckId}@`) ? deck.deck : null;
}
