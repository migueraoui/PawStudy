import { useMemo } from 'react';
import { Link } from 'react-router';
import { useProfileName } from '../account/useProfileName';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSettings } from '../../app/settingsContext';
import { DEFAULT_DECK_ID } from '../../content/loader';
import { useCatalog } from '../../content/useContent';
import { db } from '../../db/db';
import { fmt, plural, t } from '../../i18n';
import { addDaysKey, studyDayKey, studyDayStart } from '../../lib/date';
import { prefersReducedMotion } from '../../lib/motionPrefs';
import { Page } from '../../ui/Page';
import card from '../../ui/Card.module.css';
import { BossTeaser } from '../boss/BossCard';
import { isOpen, sortModules, useCatalogData } from '../catalog/useCatalogData';
import { displayedStreak, levelProgress, streakLost } from '../gamification/engine';
import { useProfile } from '../gamification/useProfile';
import { MoodPaw } from '../mood/MoodPaw';
import styles from './HomeScreen.module.css';
import { useDueCounts } from './useDueCounts';

function greeting(now = new Date()): string {
  const h = now.getHours();
  return h >= 18 || h < 4 ? t.home.greetingEvening : t.home.greetingMorning;
}

const weekdayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'narrow' });

export default function HomeScreen() {
  const name = useProfileName();
  const { settings } = useSettings();
  const profile = useProfile();
  const counts = useDueCounts(DEFAULT_DECK_ID);
  const todayKey = studyDayKey();
  const streak = displayedStreak(profile, todayKey);
  const lost = streakLost(profile, todayKey);
  const lp = levelProgress(profile.xp);
  const animated = settings.mascotAnimated && !settings.reduceMotion && !prefersReducedMotion();

  // every course: Dr. Paw's mood (cards left today) and the bosses waiting to be fought
  const catalog = useCatalog();
  const modules = useMemo(() => sortModules(catalog.modules).filter(isOpen), [catalog]);
  const courses = useMemo(() => modules.flatMap((m) => m.decks), [modules]);
  const { counts: all } = useCatalogData(modules);
  const dueSeen = all ? [...all.values()].reduce((n, c) => n + c.learning + c.review, 0) : null;

  // Paw calendar: did the user study on each of the last 7 days?
  const week = useLiveQuery(async () => {
    const from = studyDayStart();
    from.setDate(from.getDate() - 6);
    const logs = await db.revlog.where('review').aboveOrEqual(from).toArray();
    const days = new Set(
      logs.filter((l) => l.mode === 'study').map((l) => studyDayKey(new Date(l.review))),
    );
    return Array.from({ length: 7 }, (_, i) => {
      const key = addDaysKey(todayKey, i - 6);
      return { key, done: days.has(key) };
    });
  }, [todayKey]);

  const due = counts ? counts.new + counts.learning + counts.review : 0;
  const minutes = counts
    ? Math.max(1, Math.ceil(((counts.new * 3 + counts.learning + counts.review) * 9) / 60))
    : 0;
  const nothingDue = counts !== null && counts !== undefined && due === 0;

  return (
    <Page title={t.nav.home} hideTitle>
      <header className={styles.hero}>
        <div className={styles.heroTop}>
          <p className={styles.hello}>
            {greeting()}
            {name && <span className={styles.helloName}> {name}</span>} <span aria-hidden>👋</span>
          </p>
          <p className={styles.streak} aria-label={plural(streak, t.home.streakLabel)}>
            <span aria-hidden>🔥</span> {streak} {t.home.days}
            {profile.freezeTokens > 0 && (
              <span
                className={styles.freeze}
                title={t.home.freezeTitle}
                aria-label={plural(profile.freezeTokens, t.home.freezes)}
              >
                🐾×{profile.freezeTokens}
              </span>
            )}
          </p>
          <Link to="/settings" className={styles.avatar} aria-label={t.account.avatarLabel}>
            {(name[0] ?? '?').toUpperCase()}
          </Link>
        </div>
        <MoodPaw dueSeen={dueSeen} name={name} level={profile.level} animated={animated} />
        <div className={styles.level}>
          <div className={styles.levelRow}>
            <span className={styles.levelName}>{t.levels[lp.level - 1]}</span>
            <span className={styles.levelXp}>
              {lp.next ? `${profile.xp} / ${lp.next} XP` : `${profile.xp} XP`}
            </span>
          </div>
          <div
            className={styles.xpTrack}
            role="progressbar"
            aria-label={t.home.xpLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(lp.ratio * 100)}
          >
            <span style={{ transform: `scaleX(${lp.ratio})` }} />
          </div>
        </div>
        {lost && <p className={styles.encourage}>{t.streakToast.lost}</p>}
      </header>

      <div className={card.card}>
        <div className={styles.cardHead}>
          <h2 className={styles.cardTitle}>{t.home.today}</h2>
          {counts && due > 0 && <span className={styles.minutes}>≈ {minutes} min</span>}
        </div>
        <dl className={styles.counts}>
          <div>
            <dt>{t.home.newCards}</dt>
            <dd className={styles.new}>{counts?.new ?? '–'}</dd>
          </div>
          <div>
            <dt>{t.home.learning}</dt>
            <dd className={styles.learning}>{counts?.learning ?? '–'}</dd>
          </div>
          <div>
            <dt>{t.home.reviews}</dt>
            <dd className={styles.review}>{counts?.review ?? '–'}</dd>
          </div>
        </dl>
        {nothingDue && (
          <p className={styles.note}>{name ? fmt(t.home.allDoneName, { name }) : t.home.allDone}</p>
        )}
        <ol className={styles.week} aria-label={t.home.weekLabel}>
          {(week ?? []).map((d) => {
            const [y, m, dd] = d.key.split('-').map(Number);
            const label = weekdayFmt.format(new Date(y ?? 0, (m ?? 1) - 1, dd ?? 1));
            return (
              <li
                key={d.key}
                data-done={d.done}
                data-today={d.key === todayKey}
                aria-label={`${d.key} ${d.done ? '✓' : ''}`}
              >
                <span className={styles.weekPaw} aria-hidden>
                  {d.done ? '🐾' : '·'}
                </span>
                <span className={styles.weekDay} aria-hidden>
                  {label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {nothingDue ? (
        <Link to="/study?mode=cram" className={`${styles.cta} ${styles.ctaSecondary}`}>
          {t.home.cram}
        </Link>
      ) : (
        <Link to="/study" className={styles.cta}>
          {t.home.reviewNow}
        </Link>
      )}

      <BossTeaser decks={courses} counts={all} />
    </Page>
  );
}
