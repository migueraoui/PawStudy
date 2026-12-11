import { useEffect, useRef } from 'react';
import { useSettings } from '../../app/settingsContext';
import { fmt, t } from '../../i18n';
import { prefersReducedMotion } from '../../lib/motionPrefs';
import { DrPaw } from '../../mascot/DrPaw';
import { Button } from '../../ui/Button';
import { Markdown } from '../../ui/Markdown';
import styles from './LevelUpOverlay.module.css';
import { useProfileName } from '../account/useProfileName';

/** Full-screen, skippable celebration when a new career level is reached. */
export function LevelUpOverlay({ level, onClose }: { level: number; onClose: () => void }) {
  const { settings } = useSettings();
  const firstName = useProfileName();
  const btn = useRef<HTMLButtonElement>(null);
  const animated = settings.mascotAnimated && !settings.reduceMotion && !prefersReducedMotion();
  useEffect(() => {
    btn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const name = t.levels[level - 1] ?? '';
  const item = t.levelUp.items[level - 1];
  return (
    <div
      className={styles.overlay}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="lvl-title"
      aria-describedby="lvl-body"
      onClick={onClose}
    >
      <div className={styles.confetti} aria-hidden>
        {Array.from({ length: 24 }, (_, i) => (
          <span key={i} style={{ '--i': i } as React.CSSProperties} />
        ))}
      </div>
      <div className={styles.panel} onClick={(e) => e.stopPropagation()}>
        <DrPaw state="levelUp" level={level} size={170} animated={animated} />
        <h2 id="lvl-title" className={styles.title}>
          {firstName ? fmt(t.levelUp.titleName, { name: firstName }) : t.levelUp.title}
        </h2>
        <div id="lvl-body">
          <Markdown className={styles.body} text={fmt(t.levelUp.body, { level: name })} />
          {item && <p className={styles.item}>{fmt(t.levelUp.unlock, { item })}</p>}
        </div>
        <Button ref={btn} block onClick={onClose}>
          {t.levelUp.continue}
        </Button>
      </div>
    </div>
  );
}
