import { useState, type KeyboardEvent, type PointerEvent } from 'react';

/**
 * Hover + keyboard focus for a chart: one active index, moved by the pointer
 * (nearest slot along x) or by the arrow keys. The tooltip shows the same thing for both.
 */
export function useRoving(
  count: number,
  step: { horizontal: number; vertical: number } = { horizontal: 1, vertical: 0 },
) {
  const [active, setActive] = useState<number | null>(null);
  const clamp = (i: number) => Math.max(0, Math.min(count - 1, i));
  return {
    active,
    setActive,
    onKeyDown(e: KeyboardEvent) {
      const cur = active ?? count - 1;
      const moves: Record<string, number> = {
        ArrowRight: step.horizontal,
        ArrowLeft: -step.horizontal,
        ArrowDown: step.vertical,
        ArrowUp: -step.vertical,
      };
      if (e.key === 'Home') setActive(0);
      else if (e.key === 'End') setActive(count - 1);
      else if (e.key === 'Escape') setActive(null);
      else if (moves[e.key]) setActive(clamp(cur + (moves[e.key] ?? 0)));
      else return;
      e.preventDefault();
    },
    onFocus: () => setActive((a) => a ?? count - 1),
    onBlur: () => setActive(null),
    /** pointer → slot index along the x axis (whole slot is the hit target) */
    pointerSlot(e: PointerEvent<HTMLElement>, slots: number) {
      const r = e.currentTarget.getBoundingClientRect();
      return Math.max(0, Math.min(slots - 1, Math.floor(((e.clientX - r.left) / r.width) * slots)));
    },
  };
}
