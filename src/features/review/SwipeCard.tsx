import { useEffect, useRef, type ReactNode } from 'react';
import { animate, m, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import type { Grade } from 'ts-fsrs';
import { t } from '../../i18n';
import type { TransitionVariant } from '../../mascot/transitions';
import { TRANSITION_MS } from '../../mascot/transitions';
import type { TransitionsLevel } from '../../db/types';
import styles from './ReviewScreen.module.css';

import { type ExitDir } from './exitDir';

interface SwipeCardProps {
  front: ReactNode;
  back: ReactNode;
  /** single-face content (QCM): no flip */
  single?: ReactNode;
  side: 'front' | 'back';
  swipeEnabled: boolean;
  reduced: boolean;
  transitions: TransitionsLevel;
  variant: TransitionVariant | null;
  /** increments when the user taps to skip the entrance */
  skipSignal: number;
  onTap: () => void;
  onSwipe: (g: Grade) => void;
  label: string;
  /** direction the card flies off when it leaves (set before rating) */
  exitDir: ExitDir;
}

/**
 * The flashcard: 3D flip, swipe to rate (← Encore, ↓ Difficile, → Bien, ↑ Facile)
 * with a tilt and a coloured label while dragging, spring-back under the threshold.
 */
export function SwipeCard(props: SwipeCardProps) {
  const { side, swipeEnabled, reduced, transitions, variant, skipSignal } = props;
  const ref = useRef<HTMLDivElement>(null);
  const withCats = !reduced && transitions === 'full' && variant !== null;
  const x = useMotionValue(withCats ? -420 : 0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-260, 260], [-12, 12]);
  const againOp = useTransform(x, [-140, -24], [1, 0]);
  const goodOp = useTransform(x, [24, 140], [0, 1]);
  const easyOp = useTransform(y, [-130, -24], [1, 0]);
  const hardOp = useTransform(y, [24, 130], [0, 1]);
  const entrance = useRef<ReturnType<typeof animate> | null>(null);

  // Entrance: carried in by the cats (full), a short slide, or nothing.
  useEffect(() => {
    if (withCats && variant) {
      const ms = TRANSITION_MS[variant];
      entrance.current =
        variant === 'kittenRun'
          ? animate(x, 0, { type: 'spring', stiffness: 300, damping: 16, duration: ms / 1000 })
          : animate(x, 0, { duration: (ms * 0.8) / 1000, ease: [0.2, 0.8, 0.2, 1] });
    }
    return () => entrance.current?.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (skipSignal > 0) entrance.current?.complete();
  }, [skipSignal]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const el = ref.current;
    const w = el?.offsetWidth ?? 320;
    const h = el?.offsetHeight ?? 400;
    const { offset, velocity } = info;
    const horizontal = Math.abs(offset.x) > Math.abs(offset.y);
    let grade: Grade | null = null;
    if (horizontal && (Math.abs(offset.x) > w * 0.3 || Math.abs(velocity.x) > 600))
      grade = (offset.x < 0 ? 1 : 3) as Grade;
    if (!horizontal && (Math.abs(offset.y) > h * 0.22 || Math.abs(velocity.y) > 600))
      grade = (offset.y < 0 ? 4 : 2) as Grade;
    if (grade) props.onSwipe(grade);
    else {
      animate(x, 0, { type: 'spring', stiffness: 500, damping: 30 });
      animate(y, 0, { type: 'spring', stiffness: 500, damping: 30 });
    }
  };

  const flipped = side === 'back';

  return (
    <m.div
      ref={ref}
      className={styles.card}
      style={{ x, y, rotate }}
      drag={swipeEnabled}
      dragDirectionLock
      dragMomentum={false}
      dragElastic={0.9}
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      onDragEnd={onDragEnd}
      custom={props.exitDir}
      variants={{
        exit: (d: ExitDir) =>
          reduced
            ? { opacity: 0, transition: { duration: 0.12 } }
            : {
                x: d.x * 560,
                y: d.y * 760,
                rotate: d.x * 18,
                opacity: 0,
                transition: { duration: 0.26, ease: [0.4, 0, 1, 1] },
              },
      }}
      exit="exit"
      initial={
        withCats
          ? false
          : transitions === 'short' && !reduced
            ? { opacity: 0, x: 48 }
            : { opacity: 0 }
      }
      animate={withCats ? undefined : { opacity: 1, x: 0 }}
      transition={{
        duration: reduced || transitions === 'off' ? 0.12 : 0.25,
        ease: [0.2, 0.8, 0.2, 1],
      }}
      onClick={props.onTap}
      role="group"
      aria-roledescription={t.review.cardRole}
      aria-label={props.label}
    >
      {props.single ? (
        <div className={styles.face}>{props.single}</div>
      ) : (
        <div className={styles.flipper} data-flipped={flipped} data-reduced={reduced}>
          <div className={`${styles.face} ${styles.faceFront}`} aria-hidden={flipped}>
            {props.front}
            {!flipped && <p className={styles.tapHint}>{t.review.tapToFlip}</p>}
          </div>
          <div className={`${styles.face} ${styles.faceBack}`} aria-hidden={!flipped}>
            {props.back}
          </div>
        </div>
      )}

      {swipeEnabled && (
        <>
          <m.span
            className={styles.swipeLabel}
            data-r="again"
            style={{ opacity: againOp }}
            aria-hidden
          >
            🐾 {t.ratings.again}
          </m.span>
          <m.span
            className={styles.swipeLabel}
            data-r="good"
            style={{ opacity: goodOp }}
            aria-hidden
          >
            {t.ratings.good} 🐾
          </m.span>
          <m.span
            className={styles.swipeLabel}
            data-r="easy"
            style={{ opacity: easyOp }}
            aria-hidden
          >
            🐾 {t.ratings.easy}
          </m.span>
          <m.span
            className={styles.swipeLabel}
            data-r="hard"
            style={{ opacity: hardOp }}
            aria-hidden
          >
            🐾 {t.ratings.hard}
          </m.span>
        </>
      )}
    </m.div>
  );
}
