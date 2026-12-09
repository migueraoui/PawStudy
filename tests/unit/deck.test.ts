import { describe, expect, it } from 'vitest';
import { deckItems, itemText } from '../../src/content/items';
import { DEFAULT_DECK_ID, loadDeck } from '../../src/content/loader';

describe('neurology deck', () => {
  it('loads, expands cloze deletions and renders every item', async () => {
    const deck = await loadDeck(DEFAULT_DECK_ID);
    const items = deckItems(deck);
    expect(deck.cards.length).toBeGreaterThanOrEqual(60);
    expect(items.length).toBe(106);
    expect(new Set(items.map((i) => i.itemId)).size).toBe(items.length);
    const sections = new Set(deck.sections.map((s) => s.id));
    for (const item of items) {
      expect(sections.has(item.section)).toBe(true);
      const { question, answer } = itemText(item);
      expect(question.trim()).not.toBe('');
      expect(answer.trim()).not.toBe('');
      expect(question).not.toMatch(/\{\{c\d+::/);
    }
  });

  it('covers every section of the course', async () => {
    const deck = await loadDeck(DEFAULT_DECK_ID);
    for (const s of deck.sections) expect(deck.cards.some((c) => c.section === s.id)).toBe(true);
  });
});
