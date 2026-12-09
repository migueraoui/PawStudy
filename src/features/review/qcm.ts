import type { ReviewItem } from '../../content/types';

/** QCM is correct when exactly the right options were chosen. */
export function qcmCorrect(item: ReviewItem, selected: number[]): boolean {
  if (item.card.type !== 'qcm') return false;
  const a = [...item.card.answers].sort();
  const s = [...selected].sort();
  return a.length === s.length && a.every((v, i) => v === s[i]);
}
