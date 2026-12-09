import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { CardTransition } from '../../mascot/CardTransition';
import { PlayLoop } from '../../mascot/PlayLoop';
import { PLAY_LOOPS, TRANSITION_MS, type TransitionVariant } from '../../mascot/transitions';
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
const VARIANTS = Object.keys(TRANSITION_MS) as TransitionVariant[];

/** A mini card stage: the card leaves, cats cross, a new card comes in. */
function TransitionDemo() {
  const [run, setRun] = useState<{ variant: TransitionVariant; n: number } | null>(null);
  const [queue, setQueue] = useState<TransitionVariant[]>([]);
  const play = (variant: TransitionVariant) => setRun((r) => ({ variant, n: (r?.n ?? 0) + 1 }));

  // « Tout jouer »: one variant after another
  useEffect(() => {
    const [next, ...rest] = queue;
    if (!next) return;
    const timer = window.setTimeout(
      () => {
        setRun((r) => ({ variant: next, n: (r?.n ?? 0) + 1 }));
        setQueue(rest);
      },
      run ? TRANSITION_MS[run.variant] + 500 : 0,
    );
    return () => window.clearTimeout(timer);
  }, [queue, run]);

  return (
    <>
      <div className={styles.stage}>
        <div
          key={`card-${run?.n ?? 0}`}
          className={styles.miniCard}
          data-run={run ? '' : undefined}
        >
          {t.lab.sampleCard}
        </div>
        {run && <CardTransition key={`tr-${run.n}`} variant={run.variant} />}
      </div>
      <div className={styles.chips}>
        {VARIANTS.map((v) => (
          <button
            key={v}
            type="button"
            className={styles.chip}
            aria-pressed={run?.variant === v}
            onClick={() => play(v)}
          >
            {t.lab.variants[v]}
          </button>
        ))}
        <button type="button" className={styles.replay} onClick={() => setQueue(VARIANTS)}>
          {t.lab.playAll}
        </button>
      </div>
    </>
  );
}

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

      <h2>{t.lab.transitions}</h2>
      <p className={styles.hint}>{t.lab.transitionsHint}</p>
      <TransitionDemo />

      <h2>{t.lab.playLoops}</h2>
      <p className={styles.hint}>{t.lab.playLoopsHint}</p>
      <ul className={styles.grid} key={`loops-${replay}`}>
        {PLAY_LOOPS.map((k) => (
          <li key={k} className={styles.cell}>
            <span className={styles.loopZone}>
              <DrPaw state={k === 'hammer' ? 'hammer' : 'thinking'} level={level} size={80} />
              <PlayLoop kind={k} />
            </span>
            <span>{t.lab.loops[k]}</span>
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
