import { useState } from 'react';
import { Link } from 'react-router';
import { DrPaw, type MascotState } from '../../mascot/DrPaw';
import { Kitten, type KittenPose } from '../../mascot/Kitten';
import { t } from '../../i18n';
import styles from './LabScreen.module.css';

const STATES: MascotState[] = [
  'idle',
  'thinking',
  'reveal',
  'again',
  'hard',
  'good',
  'easy',
  'streak',
  'levelUp',
  'sleep',
  'curious',
  'wink',
  'hammer',
];
const POSES: KittenPose[] = ['walk', 'trot', 'run', 'slide', 'sit', 'bat', 'look', 'nap'];

/** « Galerie des animations »: every mascot state, outfit level and kitten cycle on one screen. */
export default function LabScreen() {
  const [level, setLevel] = useState(3);
  // Re-mount the grid to replay one-shot animations.
  const [replay, setReplay] = useState(0);

  return (
    <div className={styles.lab}>
      <header className={styles.header}>
        <Link to="/settings" className={styles.back}>
          ← {t.settings.title}
        </Link>
        <h1>{t.lab.title}</h1>
        <p className={styles.hint}>{t.lab.hint}</p>
        <div className={styles.controls}>
          <label>
            {t.lab.level} {level}
            <input
              type="range"
              min={1}
              max={7}
              value={level}
              onChange={(e) => setLevel(Number(e.currentTarget.value))}
            />
          </label>
          <button type="button" className={styles.replay} onClick={() => setReplay((n) => n + 1)}>
            {t.lab.replay}
          </button>
        </div>
      </header>

      <h2>Dr. Paw</h2>
      <ul className={styles.grid} key={replay}>
        {STATES.map((s) => (
          <li key={s} className={styles.cell} data-testid={`state-${s}`}>
            <DrPaw state={s} level={level} size={110} />
            <span>{s}</span>
          </li>
        ))}
      </ul>

      <h2>{t.lab.levels}</h2>
      <ul className={styles.row}>
        {[1, 2, 3, 4, 5, 6, 7].map((l) => (
          <li key={l} className={styles.cell}>
            <DrPaw state="idle" level={l} size={80} />
            <span>{t.levels[l - 1]}</span>
          </li>
        ))}
      </ul>

      <h2>{t.lab.kittens}</h2>
      <ul className={styles.grid}>
        {POSES.map((p, i) => (
          <li key={p} className={styles.cell}>
            <Kitten
              pose={p}
              coat={(['ginger', 'grey', 'cream', 'black'] as const)[i % 4]}
              size={96}
              carry={p === 'trot'}
              steth={p === 'walk'}
            />
            <span>{p}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
