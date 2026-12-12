import type { ReviewItem } from '../../content/types';

/** QCM is correct when exactly the right options were chosen. */
export function qcmCorrect(item: ReviewItem, selected: number[]): boolean {
  if (item.card.type !== 'qcm') return false;
  const a = [...item.card.answers].sort();
  const s = [...selected].sort();
  return a.length === s.length && a.every((v, i) => v === s[i]);
}

/** Fisher–Yates: a fresh order of 0…n-1 (QCM options are shown in this order). */
export function shuffledOrder(n: number, random: () => number = Math.random): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j] as number, order[i] as number];
  }
  return order;
}
