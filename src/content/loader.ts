import indexJson from '../../content/decks/index.json';
import { db } from '../db/db';
import { CATALOG_ID } from './remote';
import type { DeckEntry, DeckFile, DeckIndex, ModuleEntry } from './types';

/** The catalog shipped inside the app (used until Firestore has been read once). */
export const bundledIndex = indexJson as DeckIndex;

// Each bundled deck is its own lazily-loaded chunk (and precached by the service worker).
const bundledDecks = import.meta.glob<DeckFile>('../../content/decks/*/*.json', {
  import: 'default',
});

export const DEFAULT_DECK_ID = 'neuro.examen';

/** The catalog to show: the one downloaded from Firestore, else the bundled one. */
export async function readCatalog(): Promise<DeckIndex> {
  const row = await db.content.get(CATALOG_ID);
  if (row) {
    try {
      const parsed = JSON.parse(row.json) as { modules?: ModuleEntry[] };
      if (Array.isArray(parsed.modules)) return { modules: parsed.modules };
    } catch {
      /* fall back to the bundled catalog */
    }
  }
  return bundledIndex;
}

export function findDeckEntry(
  index: DeckIndex,
  deckId: string,
): { module: ModuleEntry; deck: DeckEntry } | null {
  for (const mod of index.modules) {
    const deck = mod.decks.find((d) => d.id === deckId);
    if (deck) return { module: mod, deck };
  }
  return null;
}

const cache = new Map<string, Promise<DeckFile>>();

function loadBundled(deckId: string): Promise<DeckFile> {
  const file = findDeckEntry(bundledIndex, deckId)?.deck.file;
  const loader = file ? bundledDecks[`../../content/decks/${file}`] : undefined;
  if (!loader) return Promise.reject(new Error(`Unknown deck ${deckId}`));
  return loader();
}

/** A deck: the copy downloaded from Firestore if there is one, else the bundled copy. */
export async function loadDeck(deckId: string): Promise<DeckFile> {
  const row = await db.content.get(deckId);
  const key = `${deckId}@${row?.hash ?? 'bundled'}`;
  let p = cache.get(key);
  if (!p) {
    p = row ? Promise.resolve(JSON.parse(row.json) as DeckFile) : loadBundled(deckId);
    cache.set(key, p);
    p.catch(() => cache.delete(key));
  }
  return p;
}
