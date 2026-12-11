import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../../src/db/db';
import { DEFAULT_DECK_ID, bundledIndex, loadDeck, readCatalog } from '../../src/content/loader';
import {
  CATALOG_ID,
  refreshContent,
  type ContentSource,
  type RemoteCatalog,
  type RemoteDeck,
} from '../../src/content/remote';
import type { DeckFile } from '../../src/content/types';

afterEach(() => db.content.clear());

async function bundledDeck(): Promise<DeckFile> {
  return structuredClone(await loadDeck(DEFAULT_DECK_ID));
}

/** Stand-in for Firestore's content/ documents that counts deck reads. */
function source(decks: Record<string, DeckFile | string>, hashes: Record<string, string>) {
  const reads: string[] = [];
  const catalog: RemoteCatalog = {
    schemaVersion: 1,
    modules: [
      {
        id: 'neuro',
        title: 'Neurologique',
        icon: 'brain',
        order: 1,
        decks: Object.keys(decks).map((id) => ({ id, title: `Deck ${id}`, hash: hashes[id] })),
      },
    ],
  };
  const src: ContentSource = {
    catalog: async () => catalog,
    deck: async (id): Promise<RemoteDeck | null> => {
      reads.push(id);
      const d = decks[id];
      if (d === undefined) return null;
      return { hash: hashes[id] ?? '', json: typeof d === 'string' ? d : JSON.stringify(d) };
    },
  };
  return { src, reads, catalog };
}

describe('course content from Firestore', () => {
  it('uses the bundled copy until Firestore has been read', async () => {
    expect(await readCatalog()).toBe(bundledIndex);
    expect((await loadDeck(DEFAULT_DECK_ID)).cards.length).toBeGreaterThan(50);
  });

  it('downloads new decks once, and again only when they change', async () => {
    const deck = await bundledDeck();
    const allCards = deck.cards;
    deck.title = 'Examen neuro (en ligne)';
    deck.cards = deck.cards.slice(0, 3);
    const v1 = source({ [DEFAULT_DECK_ID]: deck }, { [DEFAULT_DECK_ID]: 'h1' });

    expect(await refreshContent(v1.src)).toEqual([DEFAULT_DECK_ID]);
    const loaded = await loadDeck(DEFAULT_DECK_ID);
    expect(loaded.title).toBe('Examen neuro (en ligne)');
    expect(loaded.cards).toHaveLength(3);
    expect((await readCatalog()).modules[0]?.decks[0]?.title).toBe(`Deck ${DEFAULT_DECK_ID}`);

    // same hash: nothing downloaded
    expect(await refreshContent(v1.src)).toEqual([]);
    expect(v1.reads).toEqual([DEFAULT_DECK_ID]);

    // new questions published: downloaded and used right away
    deck.cards = allCards.slice(0, 5);
    const v2 = source({ [DEFAULT_DECK_ID]: deck }, { [DEFAULT_DECK_ID]: 'h2' });
    expect(await refreshContent(v2.src)).toEqual([DEFAULT_DECK_ID]);
    expect((await loadDeck(DEFAULT_DECK_ID)).cards).toHaveLength(5);
  });

  it('skips a broken or mismatched deck and keeps the copy it had', async () => {
    const good = source({ [DEFAULT_DECK_ID]: await bundledDeck() }, { [DEFAULT_DECK_ID]: 'h1' });
    await refreshContent(good.src);
    const broken = source({ [DEFAULT_DECK_ID]: '{not json' }, { [DEFAULT_DECK_ID]: 'h2' });
    expect(await refreshContent(broken.src)).toEqual([]);
    expect((await db.content.get(DEFAULT_DECK_ID))?.hash).toBe('h1');
    const wrongId = await bundledDeck();
    wrongId.id = 'other.deck';
    expect(
      await refreshContent(source({ [DEFAULT_DECK_ID]: wrongId }, { [DEFAULT_DECK_ID]: 'h3' }).src),
    ).toEqual([]);
  });

  it('forgets decks removed from the catalog', async () => {
    const two = await bundledDeck();
    two.id = 'neuro.extra';
    await refreshContent(
      source(
        { [DEFAULT_DECK_ID]: await bundledDeck(), 'neuro.extra': two },
        { [DEFAULT_DECK_ID]: 'a', 'neuro.extra': 'b' },
      ).src,
    );
    expect((await db.content.toCollection().primaryKeys()).sort()).toEqual(
      [CATALOG_ID, DEFAULT_DECK_ID, 'neuro.extra'].sort(),
    );
    await refreshContent(
      source({ [DEFAULT_DECK_ID]: await bundledDeck() }, { [DEFAULT_DECK_ID]: 'a' }).src,
    );
    expect(await db.content.get('neuro.extra')).toBeUndefined();
  });

  it('does nothing when Firestore has no content yet', async () => {
    expect(await refreshContent({ catalog: async () => null, deck: async () => null })).toEqual([]);
    expect(await db.content.count()).toBe(0);
  });
});
