import indexJson from '../../content/decks/index.json';
import type { DeckFile, DeckIndex } from './types';

export const deckIndex = indexJson as DeckIndex;

// Each deck is its own lazily-loaded chunk (and precached by the service worker).
const deckModules = import.meta.glob<DeckFile>('../../content/decks/*/*.json', {
  import: 'default',
});

const cache = new Map<string, Promise<DeckFile>>();

export function findDeckEntry(deckId: string) {
  for (const mod of deckIndex.modules) {
    const deck = mod.decks.find((d) => d.id === deckId);
    if (deck) return { module: mod, deck };
  }
  return null;
}

export function allDeckIds(): string[] {
  return deckIndex.modules.flatMap((m) => m.decks.map((d) => d.id));
}

export function loadDeck(deckId: string): Promise<DeckFile> {
  const cached = cache.get(deckId);
  if (cached) return cached;
  const entry = findDeckEntry(deckId);
  if (!entry) return Promise.reject(new Error(`Unknown deck ${deckId}`));
  const loader = deckModules[`../../content/decks/${entry.deck.file}`];
  if (!loader) return Promise.reject(new Error(`Deck file missing: ${entry.deck.file}`));
  const promise = loader();
  cache.set(deckId, promise);
  return promise;
}

export const DEFAULT_DECK_ID = 'neuro.examen';
