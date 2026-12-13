import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useSettings } from '../../app/settingsContext';
import { splitCourseTitle } from '../../content/courseTitle';
import type { DeckEntry } from '../../content/types';
import { fmt, plural, t } from '../../i18n';
import { haptic } from '../../lib/haptics';
import { prefersReducedMotion } from '../../lib/motionPrefs';
import { sounds } from '../../lib/sound';
import type { DeckCounts } from '../home/useDueCounts';
import { BossMonster } from './BossMonster';
import { BOSS_MIN_QCM, bossStars, bossUnlocked } from './bossRules';
import { useAchievements, useBossIdentity } from './useBossIdentity';
import styles from './BossCard.module.css';

const B = t.boss;
const REVEALED_KEY = 'ps.boss.revealed';

/** Courses whose boss has already made its « Nouveau boss débloqué ! » entrance on this phone. */
function revealedBosses(): Set<string> {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(REVEALED_KEY) ?? '[]');
    return new Set(Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function markRevealed(deckId: string) {
  try {
    const set = revealedBosses();
    set.add(deckId);
    localStorage.setItem(REVEALED_KEY, JSON.stringify([...set]));
  } catch {
    // private mode: the entrance may play again, no harm
  }
}

function useAnimated() {
  const { settings } = useSettings();
  return settings.mascotAnimated && !settings.reduceMotion && !prefersReducedMotion();
}

export function Stars({ n, label }: { n: number; label?: boolean }) {
  return (
    <span
      className={styles.stars}
      role="img"
      aria-label={label === false ? undefined : plural(n, B.stars)}
      aria-hidden={label === false || undefined}
    >
      {[0, 1, 2].map((i) => (
        <span key={i} data-on={i < n || undefined} aria-hidden>
          ★
        </span>
      ))}
    </span>
  );
}

type Status = 'locked' | 'ready' | 'beaten';

/** The course page's boss: hidden (with how much is left to discover), waiting, or beaten. */
export function BossCard({
  deckId,
  counts,
}: {
  deckId: string;
  counts: DeckCounts | null | undefined;
}) {
  const achievements = useAchievements();
  const boss = useBossIdentity(deckId);
  const animated = useAnimated();
  const [seenBefore] = useState(revealedBosses);

  const stars = achievements ? bossStars(achievements, deckId) : 0;
  const status: Status | null =
    !counts || !achievements || counts.qcm < BOSS_MIN_QCM
      ? null
      : stars > 0
        ? 'beaten'
        : bossUnlocked(counts)
          ? 'ready'
          : 'locked';
  // the first time a waiting boss is shown, it drops in with a sound
  const reveal = status === 'ready' && !seenBefore.has(deckId);

  useEffect(() => {
    if (!reveal) return;
    markRevealed(deckId);
    sounds.bossAppear();
    haptic('levelUp');
  }, [reveal, deckId]);

  if (!status || !counts) return null;

  const ratio = counts.discovered / Math.max(1, counts.total);
  return (
    <section
      className={styles.card}
      data-status={status}
      data-reveal={reveal || undefined}
      data-animated={animated || undefined}
      aria-labelledby={`boss-${deckId}`}
    >
      {reveal && <p className={styles.ribbon}>✨ {B.revealed}</p>}
      <div className={styles.monster}>
        <BossMonster
          color={boss.color}
          state={reveal ? 'enter' : status === 'beaten' ? 'ko' : 'idle'}
          silhouette={status === 'locked'}
          size={84}
          animated={animated && status !== 'locked'}
        />
        {status === 'locked' && (
          <span className={styles.lock} aria-hidden>
            🔒
          </span>
        )}
      </div>
      <div className={styles.text}>
        <p className={styles.kicker}>{B.cardTitle}</p>
        {status === 'locked' && (
          <>
            <h2 id={`boss-${deckId}`} className={styles.title}>
              {B.lockedTitle}
            </h2>
            <p className={styles.body}>{B.lockedBody}</p>
            <div
              className={styles.bar}
              role="progressbar"
              aria-label={fmt(B.lockedProgress, { n: counts.discovered, total: counts.total })}
              aria-valuemin={0}
              aria-valuemax={counts.total}
              aria-valuenow={counts.discovered}
            >
              <span style={{ transform: `scaleX(${ratio})` }} />
            </div>
            <p className={styles.count}>
              {fmt(B.lockedProgress, { n: counts.discovered, total: counts.total })}
            </p>
          </>
        )}
        {status === 'ready' && (
          <>
            <h2 id={`boss-${deckId}`} className={styles.title}>
              {B.readyTitle}
            </h2>
            <p className={styles.body}>{fmt(B.readyBody, { name: boss.name })}</p>
            <Link to={`/boss/${deckId}`} className={styles.fight}>
              ⚔️ {B.fight}
            </Link>
          </>
        )}
        {status === 'beaten' && (
          <>
            <h2 id={`boss-${deckId}`} className={styles.title}>
              🏆 {fmt(B.beatenName, { name: boss.name })}
            </h2>
            <p className={styles.body}>
              {B.record} <Stars n={stars} />
              {stars === 3 && <span className={styles.perfect}> {B.beatenPerfect}</span>}
            </p>
            <Link to={`/boss/${deckId}`} className={styles.rematch}>
              ⚔️ {B.rematch}
            </Link>
          </>
        )}
      </div>
    </section>
  );
}

/** Home: the first boss waiting to be fought, straight into the fight. */
export function BossTeaser({
  decks,
  counts,
}: {
  decks: readonly DeckEntry[];
  counts: Map<string, DeckCounts> | null;
}) {
  const achievements = useAchievements();
  const animated = useAnimated();
  const ready = useMemo(
    () =>
      counts && achievements
        ? decks.filter((d) => {
            const c = counts.get(d.id);
            return c && bossUnlocked(c) && bossStars(achievements, d.id) === 0;
          })
        : [],
    [decks, counts, achievements],
  );
  const first = ready[0];
  const boss = useBossIdentity(first?.id ?? '');
  if (!first) return null;
  const others = ready.length - 1;
  return (
    <Link to={`/boss/${first.id}`} className={styles.teaser} data-animated={animated || undefined}>
      <span className={styles.teaserMonster} aria-hidden>
        <BossMonster color={boss.color} state="idle" size={60} animated={animated} />
      </span>
      <span className={styles.teaserText}>
        <span className={styles.teaserTitle}>⚔️ {B.homeTitle}</span>
        <span className={styles.teaserCourse}>
          {fmt(B.homeCourse, { name: boss.name, course: splitCourseTitle(first.title).name })}
        </span>
        {others > 0 && <span className={styles.teaserMore}>{plural(others, B.homeMore)}</span>}
      </span>
      <span className={styles.teaserChev} aria-hidden>
        ›
      </span>
    </Link>
  );
}
