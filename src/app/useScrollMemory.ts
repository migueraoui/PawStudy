import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router';

/** Last scroll position of each screen (by path), for this app session. */
const positions = new Map<string, number>();

/**
 * Each screen keeps its own scroll position: leaving Réviser half-way down and
 * opening Decks shows Decks from where it was left (the top the first time),
 * and coming back to Réviser finds it half-way down again.
 */
export function useScrollMemory() {
  const { pathname } = useLocation();
  const current = useRef(pathname);
  const restoring = useRef(false);

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const onScroll = () => {
      if (!restoring.current) positions.set(current.current, window.scrollY);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // before paint, so the new screen never shows up at the old screen's position
  useLayoutEffect(() => {
    current.current = pathname;
    const target = positions.get(pathname) ?? 0;
    window.scrollTo({ top: target, behavior: 'instant' });
    if (target === 0 || Math.abs(window.scrollY - target) < 2) return;

    // The screen may still be loading (code, data) and too short to scroll that far:
    // try again each frame for a moment, and give up as soon as the user touches it.
    restoring.current = true;
    const until = performance.now() + 1500;
    let frame = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      restoring.current = false;
      for (const e of ['touchstart', 'wheel', 'keydown'] as const) {
        window.removeEventListener(e, stop);
      }
    };
    const step = () => {
      window.scrollTo({ top: target, behavior: 'instant' });
      if (Math.abs(window.scrollY - target) < 2 || performance.now() > until) {
        positions.set(pathname, window.scrollY);
        stop();
      } else {
        frame = requestAnimationFrame(step);
      }
    };
    for (const e of ['touchstart', 'wheel', 'keydown'] as const) {
      window.addEventListener(e, stop, { passive: true });
    }
    frame = requestAnimationFrame(step);
    return stop;
  }, [pathname]);
}
