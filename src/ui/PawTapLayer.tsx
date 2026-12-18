import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../lib/motionPrefs';
import { pawSpriteSvg, pawStampSvg } from './realPaw';
import styles from './PawTapLayer.module.css';

const POOL_SIZE = 8;
const TRAIL_STEP = 40;

/**
 * Full-screen, click-through layer that stamps a realistic cat paw wherever the user
 * taps, and a short trail of small prints while dragging. DOM nodes are pooled
 * and animated with the Web Animations API, so React never re-renders.
 */
export function PawTapLayer({ enabled = true }: { enabled?: boolean }) {
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || !enabled) return;

    // the paw is drawn once; every pooled stamp reuses it
    const sprite = document.createElement('div');
    sprite.innerHTML = pawSpriteSvg();
    layer.appendChild(sprite);
    const pool: HTMLDivElement[] = [];
    for (let i = 0; i < POOL_SIZE * 2; i++) {
      const el = document.createElement('div');
      el.className = styles.paw ?? '';
      el.innerHTML = pawStampSvg();
      el.style.opacity = '0';
      layer.appendChild(el);
      pool.push(el);
    }
    let next = 0;
    let trail: { x: number; y: number; side: number } | null = null;

    const stamp = (x: number, y: number, scale: number, small: boolean) => {
      const el = pool[next];
      next = (next + 1) % pool.length;
      if (!el) return;
      el.getAnimations().forEach((a) => a.cancel());
      const reduced = prefersReducedMotion();
      const rot = Math.round(Math.random() * 40 - 20);
      el.dataset.small = String(small);
      if (reduced) {
        el.animate(
          [
            {
              transform: `translate(${x}px, ${y}px) translate(-50%, -50%) scale(0.35)`,
              opacity: 0.6,
            },
            {
              transform: `translate(${x}px, ${y}px) translate(-50%, -50%) scale(0.35)`,
              opacity: 0,
            },
          ],
          { duration: 220, easing: 'linear' },
        );
        return;
      }
      const base = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${rot}deg)`;
      // pop in with a little bounce, stay fully visible a moment, then fade
      el.animate(
        [
          {
            transform: `${base} scale(${0.5 * scale})`,
            opacity: 0,
            easing: 'cubic-bezier(.2,.8,.2,1)',
          },
          { transform: `${base} scale(${1.1 * scale})`, opacity: 1, offset: 0.16 },
          { transform: `${base} scale(${scale})`, opacity: 1, offset: 0.3 },
          { transform: `${base} scale(${scale})`, opacity: 1, offset: 0.55, easing: 'ease-in' },
          { transform: `${base} scale(${0.94 * scale})`, opacity: 0 },
        ],
        { duration: small ? 560 : 820, easing: 'linear' },
      );
    };

    const onDown = (e: PointerEvent) => {
      if (document.documentElement.dataset.pawTaps === 'off') return;
      stamp(e.clientX, e.clientY, 1, false);
      trail = { x: e.clientX, y: e.clientY, side: 1 };
    };
    const onMove = (e: PointerEvent) => {
      if (!trail || prefersReducedMotion()) return;
      const dx = e.clientX - trail.x;
      const dy = e.clientY - trail.y;
      const dist = Math.hypot(dx, dy);
      if (dist < TRAIL_STEP) return;
      // offset left/right of the path like real footprints
      const nx = (-dy / dist) * 8 * trail.side;
      const ny = (dx / dist) * 8 * trail.side;
      stamp(e.clientX + nx, e.clientY + ny, 0.5, true);
      trail = { x: e.clientX, y: e.clientY, side: -trail.side };
    };
    const onUp = () => {
      trail = null;
    };

    const opts: AddEventListenerOptions = { capture: true, passive: true };
    document.addEventListener('pointerdown', onDown, opts);
    document.addEventListener('pointermove', onMove, opts);
    document.addEventListener('pointerup', onUp, opts);
    document.addEventListener('pointercancel', onUp, opts);
    return () => {
      document.removeEventListener('pointerdown', onDown, opts);
      document.removeEventListener('pointermove', onMove, opts);
      document.removeEventListener('pointerup', onUp, opts);
      document.removeEventListener('pointercancel', onUp, opts);
      pool.forEach((el) => el.remove());
      sprite.remove();
    };
  }, [enabled]);

  return <div ref={layerRef} className={styles.layer} aria-hidden />;
}
