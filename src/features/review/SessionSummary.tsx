import { useNavigate } from 'react-router';
import { useSettings } from '../../app/settingsContext';
import { fmt, plural, t } from '../../i18n';
import { prefersReducedMotion } from '../../lib/motionPrefs';
import { DrPaw } from '../../mascot/DrPaw';
import { Button } from '../../ui/Button';
import { BOSS_MIN_QCM, bossStars, bossUnlocked } from '../boss/bossRules';
import { useAchievements } from '../boss/useBossIdentity';
import { levelProgress } from '../gamification/engine';
import { useDueCounts } from '../home/useDueCounts';
import { useProfile } from '../gamification/useProfile';
import { useProfileName } from '../account/useProfileName';
import type { SessionStats } from './useReviewSession';
import styles from './ReviewScreen.module.css';

interface Props {
  stats: SessionStats;
  mode: 'study' | 'cram';
  level: number;
  streak: number;
  deckId: string;
  section?: string;
}

export function SessionSummary({ stats, mode, deckId, section }: Props) {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const profile = useProfile();
  const name = useProfileName();
  const minutes = Math.max(1, Math.round((stats.endedAt - stats.startedAt) / 60000));
  const accuracy = stats.count ? Math.round((stats.correct / stats.count) * 100) : 0;
  const lp = levelProgress(profile.xp);
  const animated = settings.mascotAnimated && !settings.reduceMotion && !prefersReducedMotion();
  const total = stats.xp + stats.bonusXp;
  const counts = useDueCounts(deckId);
  const achievements = useAchievements();
  // the whole course is discovered and its boss not beaten yet: invite to the fight
  const bossReady =
    !!counts &&
    !!achievements &&
    counts.qcm >= BOSS_MIN_QCM &&
    bossUnlocked(counts) &&
    bossStars(achievements, deckId) === 0;

  return (
    <main className={styles.summary}>
      <DrPaw state="streak" level={profile.level} size={150} animated={animated} />
      <h1>{name ? fmt(t.summary.titleName, { name }) : t.summary.title}</h1>
      <dl className={styles.summaryStats}>
        <div>
          <dd>{stats.count}</dd>
          <dt>{t.summary.cards}</dt>
        </div>
        <div>
          <dd>{accuracy} %</dd>
          <dt>{t.summary.accuracy}</dt>
        </div>
        <div>
          <dd>{minutes} min</dd>
          <dt>{t.summary.time}</dt>
        </div>
      </dl>
      <p className={styles.summaryXp}>{fmt(t.summary.xp, { xp: total })}</p>
      {stats.bonusXp > 0 && (
        <p className={styles.summaryNote}>{fmt(t.summary.bonus, { bonus: stats.bonusXp })}</p>
      )}
      {mode === 'study' && profile.streak > 0 && (
        <p className={styles.summaryNote}>🔥 {plural(profile.streak, t.summary.streak)}</p>
      )}
      <div
        className={styles.summaryLevel}
        aria-label={`${t.levels[lp.level - 1]} ${Math.round(lp.ratio * 100)} %`}
      >
        <span>{t.levels[lp.level - 1]}</span>
        <span className={styles.xpTrack}>
          <span style={{ transform: `scaleX(${lp.ratio})` }} />
        </span>
      </div>
      {bossReady && (
        <div className={styles.summaryBoss}>
          <p>{t.summary.bossReady}</p>
          <Button block onClick={() => navigate(`/boss/${deckId}`)}>
            ⚔️ {t.summary.bossFight}
          </Button>
        </div>
      )}
      <div className={styles.summaryActions}>
        <Button block onClick={() => navigate('/')}>
          {t.summary.home}
        </Button>
        <Button
          block
          variant="secondary"
          onClick={() =>
            navigate(
              `/review?deck=${deckId}${section ? `&section=${section}` : ''}&mode=cram&r=${Date.now()}`,
            )
          }
        >
          {t.summary.cram}
        </Button>
      </div>
    </main>
  );
}
