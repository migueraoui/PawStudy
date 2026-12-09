import { clozeIndexes } from '../srs/cloze';
import type { DeckFile, ReviewItem } from './types';

/** Expand a deck into schedulable items (cloze cards give one item per deletion). */
export function deckItems(deck: DeckFile): ReviewItem[] {
  const items: ReviewItem[] = [];
  let order = 0;
  for (const card of deck.cards) {
    if (card.type === 'cloze') {
      for (const n of clozeIndexes(card.text)) {
        items.push({
          itemId: `${card.id}#c${n}`,
          deckId: deck.id,
          section: card.section,
          card,
          clozeIndex: n,
          order: order++,
        });
      }
    } else {
      items.push({ itemId: card.id, deckId: deck.id, section: card.section, card, order: order++ });
    }
  }
  return items;
}

/** Plain-text question/answer for browse & search. */
export function itemText(item: ReviewItem): { question: string; answer: string } {
  const c = item.card;
  switch (c.type) {
    case 'basic':
      return { question: c.front, answer: c.back };
    case 'qcm':
      return {
        question: c.question,
        answer: c.answers.map((i) => c.options[i]).join(' · '),
      };
    case 'cloze': {
      const re = /\{\{c(\d+)::(.*?)(?:::(.*?))?\}\}/g;
      const q = c.text.replace(re, (_m, n: string, a: string) =>
        Number(n) === item.clozeIndex ? '[…]' : a,
      );
      const answer = [...c.text.matchAll(re)]
        .filter((m) => Number(m[1]) === item.clozeIndex)
        .map((m) => m[2])
        .join(' · ');
      return { question: q, answer };
    }
  }
}
