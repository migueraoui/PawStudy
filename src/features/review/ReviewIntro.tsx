import { useEffect, useState } from 'react';
import { fmt, t } from '../../i18n';
import { DrPaw } from '../../mascot/DrPaw';
import styles from './ReviewIntro.module.css';

/** Total length; the last 450 ms are the exit. */
export const INTRO_MS = 2450;
const GO_AT = 1200;
const OUT_AT = 2000;

/**
 * Plays once before the first question: Dr. Paw shuffles the deck, asks « Prête ? »,
 * then « C'est parti ! ». A tap or any key skips it.
 */
export function ReviewIntro({
  title,
  subtitle,
  name,
  level,
  animated,
  onDone,
}: {
  title: string;
  subtitle: string;
  name: string;
  level: number;
  animated: boolean;
  onDone: () => void;
}) {
  const [phase, setPhase] = useState<'ready' | 'go' | 'out'>('ready');

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setPhase('go'), GO_AT),
      window.setTimeout(() => setPhase('out'), OUT_AT),
      window.setTimeout(onDone, INTRO_MS),
    ];
    const skip = () => onDone();
    window.addEventListener('pointerdown', skip, { capture: true });
    window.addEventListener('keydown', skip, { capture: true });
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('pointerdown', skip, { capture: true });
      window.removeEventListener('keydown', skip, { capture: true });
    };
  }, [onDone]);

  return (
    <div className={styles.intro} data-phase={phase} role="status" aria-label={t.intro.go}>
      <div className={styles.cat}>
        <DrPaw
          state={phase === 'ready' ? 'curious' : 'easy'}
          level={level}
          size={128}
          animated={animated}
        />
      </div>
      <div className={styles.cards} aria-hidden>
        <span className={styles.card} data-i="0" />
        <span className={styles.card} data-i="1" />
        <span className={styles.card} data-i="2">
          <span className={styles.cardPaw}>🐾</span>
        </span>
      </div>
      <p className={styles.say} aria-hidden>
        <span key={phase === 'ready' ? 'ready' : 'go'} className={styles.sayText}>
          {phase === 'ready'
            ? name
              ? fmt(t.intro.readyName, { name })
              : t.intro.ready
            : t.intro.go}
        </span>
      </p>
      <p className={styles.deck}>
        <strong>{title}</strong>
        <span>{subtitle}</span>
      </p>
      <p className={styles.skip} aria-hidden>
        {t.intro.skip}
      </p>
    </div>
  );
}
