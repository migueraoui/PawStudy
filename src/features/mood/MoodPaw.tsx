import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { getProfile } from '../../db/profile';
import { fmt, plural, t } from '../../i18n';
import { studyDayKey } from '../../lib/date';
import { haptic } from '../../lib/haptics';
import { sounds } from '../../lib/sound';
import { DrPaw, type MascotState } from '../../mascot/DrPaw';
import { displayedStreak } from '../gamification/engine';
import { todaysStudyLogs } from '../home/useDueCounts';
import {
  computeMood,
  heartsSeenToday,
  MOOD_FACE,
  MOOD_HEARTS,
  rememberHearts,
  type Mood,
} from './mood';
import styles from './MoodPaw.module.css';

const M = t.mood;
/** taps within this window that make Dr. Paw giggle */
const TICKLE_TAPS = 5;
const TICKLE_WINDOW_MS = 2500;

interface Pet {
  seq: number;
  text: string;
  state: MascotState;
  tickle: boolean;
}

function moodText(mood: Mood, name: string, dueSeen: number, streak: number): string {
  switch (mood) {
    case 'proud':
      return name ? fmt(M.say.proudName, { name }) : M.say.proud;
    case 'happy':
      return plural(dueSeen, M.say.happy);
    case 'eager':
      return streak > 0 ? plural(streak, M.say.eager) : M.say.eagerPlain;
    default:
      return M.say[mood];
  }
}

/**
 * Home's Dr. Paw: his mood follows today's work (hearts out of 5, new ones pop
 * in after a session), and he can be petted (a tap: « miaou » and hearts;
 * five quick taps: he giggles).
 */
export function MoodPaw({
  dueSeen,
  name,
  level,
  animated,
}: {
  /** due cards already seen, all courses (null while loading) */
  dueSeen: number | null;
  name: string;
  level: number;
  animated: boolean;
}) {
  const todayKey = studyDayKey();
  const profile = useLiveQuery(() => getProfile(db), []);
  const reviewsToday = useLiveQuery(
    async () => (await todaysStudyLogs(new Date())).length,
    [todayKey],
  );
  const result =
    profile && dueSeen !== null && reviewsToday !== undefined
      ? computeMood({
          now: new Date(),
          todayKey,
          lastStudyDay: profile.lastStudyDay,
          totalReviews: profile.totalReviews,
          reviewsToday,
          dueSeen,
          bonusDay: profile.bonusDay,
        })
      : null;
  const hearts = result?.hearts ?? 0;

  // hearts won since the last visit today pop in, one note each
  const [seenAtOpen] = useState(() => heartsSeenToday(todayKey));
  const gainFrom = result && seenAtOpen !== null && seenAtOpen < hearts ? seenAtOpen : null;
  const [happierDone, setHappierDone] = useState(false);
  const ready = result !== null;
  useEffect(() => {
    if (ready) rememberHearts(todayKey, hearts);
  }, [ready, hearts, todayKey]);
  useEffect(() => {
    if (gainFrom === null) return;
    const ids = Array.from({ length: hearts - gainFrom }, (_, k) =>
      window.setTimeout(
        () => {
          sounds.heart(k);
          haptic('tap');
        },
        (animated ? 700 : 100) + k * 320,
      ),
    );
    ids.push(window.setTimeout(() => setHappierDone(true), 3400));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [gainFrom, hearts, animated]);

  // petting
  const [pet, setPet] = useState<Pet | null>(null);
  const petCount = useRef(0);
  const taps = useRef<number[]>([]);
  const onPet = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((at) => now - at < TICKLE_WINDOW_MS), now];
    const tickle = taps.current.length >= TICKLE_TAPS;
    if (tickle) taps.current = [];
    const seq = ++petCount.current;
    if (tickle) {
      sounds.giggle();
      haptic('levelUp');
    } else {
      sounds.meow(0.9 + Math.random() * 0.35);
      haptic('tap');
    }
    setPet({
      seq,
      tickle,
      text: tickle ? M.tickle : (M.petReplies[(seq - 1) % M.petReplies.length] ?? M.petReplies[0]),
      state: tickle ? 'levelUp' : seq % 2 ? 'good' : 'easy',
    });
  };
  useEffect(() => {
    if (!pet) return;
    const id = window.setTimeout(() => setPet(null), pet.tickle ? 2600 : 1700);
    return () => window.clearTimeout(id);
  }, [pet]);

  const mood = result?.mood;
  const streak = profile ? displayedStreak(profile, todayKey) : 0;
  const text = pet
    ? pet.text
    : gainFrom !== null && !happierDone
      ? M.happier
      : mood
        ? moodText(mood, name, dueSeen ?? 0, streak)
        : '';
  const face: MascotState = pet?.state ?? (mood ? MOOD_FACE[mood] : 'idle');

  return (
    <div className={styles.mood} data-mood={mood} data-animated={animated || undefined}>
      <button type="button" className={styles.paw} onClick={onPet} aria-label={M.pet}>
        <DrPaw
          key={pet ? `pet${pet.seq}` : 'mood'}
          state={face}
          level={level}
          size={100}
          animated={animated}
        />
        {pet && animated && (
          <span key={pet.seq} className={styles.floats} aria-hidden>
            {(pet.tickle ? [0, 1, 2, 3, 4] : [0, 1, 2]).map((i) => (
              <span key={i} style={{ '--i': i } as CSSProperties}>
                {pet.tickle ? '✨' : '💗'}
              </span>
            ))}
          </span>
        )}
      </button>
      <div className={styles.side}>
        <p
          key={pet ? `t${pet.seq}` : text}
          className={styles.bubble}
          data-empty={!text || undefined}
          aria-live="polite"
        >
          {text || ' '}
        </p>
        {mood && (
          <p className={styles.line}>
            <span className={styles.name}>{M.names[mood]}</span>
            <span className={styles.hearts} role="img" aria-label={fmt(M.hearts, { n: hearts })}>
              {Array.from({ length: MOOD_HEARTS }, (_, i) => {
                const gain = gainFrom !== null && i >= gainFrom && i < hearts;
                return (
                  <span
                    key={i}
                    data-on={i < hearts || undefined}
                    data-gain={gain || undefined}
                    style={gain ? ({ '--k': i - (gainFrom ?? 0) } as CSSProperties) : undefined}
                    aria-hidden
                  >
                    ♥
                  </span>
                );
              })}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
