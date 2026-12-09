import { useEffect, useRef, useState } from 'react';
import { LogoMark } from '../../brand/Logo';
import { DrPaw } from '../../mascot/DrPaw';
import { t } from '../../i18n';
import { prefersReducedMotion } from '../../lib/motionPrefs';
import styles from './Splash.module.css';

interface SplashProps {
  /** first launch: longer, neutral background, cat peek */
  firstLaunch: boolean;
  /** 0–1 real loading progress (DB, deck, fonts) */
  progress: number;
  ready: boolean;
  onDone: () => void;
}

const FIRST_MS = 2800;
const LATER_MS = 1150;

/**
 * Launch animation: paws walk across, the last one becomes the logo, the
 * wordmark writes in, Dr. Paw peeks and winks. Tap anywhere to skip.
 * The screen never claims 100 % before loading is really finished.
 */
export function Splash({ firstLaunch, progress, ready, onDone }: SplashProps) {
  const [reduced] = useState(prefersReducedMotion);
  const minMs = reduced ? 300 : firstLaunch ? FIRST_MS : LATER_MS;
  const [minElapsed, setMinElapsed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const doneRef = useRef(false);
  const [line] = useState(() => {
    const lines = t.splash.lines;
    return lines[Math.floor(Math.random() * lines.length)] ?? lines[0];
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setMinElapsed(true), minMs);
    return () => window.clearTimeout(timer);
  }, [minMs]);

  useEffect(() => {
    if (!(minElapsed && ready) || doneRef.current) return;
    doneRef.current = true;
    setLeaving(true);
    const timer = window.setTimeout(onDone, reduced ? 120 : 320);
    return () => window.clearTimeout(timer);
  }, [minElapsed, ready, onDone, reduced]);

  const paws = firstLaunch ? 5 : 2;
  const letters = t.app.name.split('');

  return (
    <div
      className={styles.splash}
      data-first={firstLaunch}
      data-reduced={reduced}
      data-leaving={leaving}
      onPointerDown={() => setMinElapsed(true)}
      role="status"
      aria-live="polite"
      aria-label={t.splash.loading}
    >
      <div className={styles.stage}>
        <div className={styles.paws} aria-hidden>
          {Array.from({ length: paws }, (_, i) => (
            <svg
              key={i}
              className={styles.paw}
              viewBox="-40 -56 80 86"
              style={{ '--i': i, '--n': paws } as React.CSSProperties}
            >
              <ellipse cx="-26" cy="-26" rx="8" ry="10.5" />
              <ellipse cx="-9" cy="-40" rx="8" ry="10.5" />
              <ellipse cx="9" cy="-40" rx="8" ry="10.5" />
              <ellipse cx="26" cy="-26" rx="8" ry="10.5" />
              <path d="M0 24 C-28 6 -32 -10 -21 -17 C-12 -22 -4 -17 0 -10 C4 -17 12 -22 21 -17 C32 -10 28 6 0 24 Z" />
            </svg>
          ))}
        </div>

        <div className={styles.logo}>
          <LogoMark size={104} />
        </div>

        <p className={styles.wordmark} aria-label={t.app.name}>
          {letters.map((ch, i) => (
            <span key={i} style={{ '--i': i } as React.CSSProperties} aria-hidden>
              {ch}
            </span>
          ))}
        </p>

        <p className={styles.line}>« {line} »</p>
      </div>

      {firstLaunch && (
        <div className={styles.peek} aria-hidden>
          <DrPaw state="wink" level={2} size={128} animated={!reduced} />
        </div>
      )}

      <div className={styles.bottom}>
        <div
          className={styles.bar}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          aria-label={t.splash.loading}
        >
          <span style={{ transform: `scaleX(${Math.max(0.04, progress)})` }} />
        </div>
        <p className={styles.credits}>{t.app.credits}</p>
      </div>
    </div>
  );
}
