import type { Grade } from 'ts-fsrs';
import { t } from '../../i18n';
import styles from './ReviewScreen.module.css';

const BUTTONS: { grade: Grade; key: 'again' | 'hard' | 'good' | 'easy'; icon: string }[] = [
  { grade: 1 as Grade, key: 'again', icon: '↺' },
  { grade: 2 as Grade, key: 'hard', icon: '~' },
  { grade: 3 as Grade, key: 'good', icon: '✓' },
  { grade: 4 as Grade, key: 'easy', icon: '★' },
];

interface RatingBarProps {
  intervals: Record<Grade, string> | null;
  onRate: (g: Grade) => void;
  /** QCM: suggested rating, highlighted */
  suggested?: Grade | null;
  disabled?: boolean;
}

export function RatingBar({ intervals, onRate, suggested, disabled }: RatingBarProps) {
  return (
    <div className={styles.ratingBar} role="group" aria-label={t.review.rateLabel}>
      {BUTTONS.map(({ grade, key, icon }, i) => (
        <button
          key={key}
          type="button"
          className={styles.rateBtn}
          data-r={key}
          data-suggested={suggested === grade || undefined}
          onClick={() => onRate(grade)}
          disabled={disabled}
          aria-keyshortcuts={String(i + 1)}
        >
          <span className={styles.rateIcon} aria-hidden>
            {icon}
          </span>
          <span className={styles.rateLabel}>{t.ratings[key]}</span>
          {intervals && <span className={styles.rateInterval}>{intervals[grade]}</span>}
        </button>
      ))}
    </div>
  );
}
