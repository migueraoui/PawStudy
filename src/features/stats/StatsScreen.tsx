import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSettings } from '../../app/settingsContext';
import { deckItems } from '../../content/items';
import { DEFAULT_DECK_ID, loadDeck } from '../../content/loader';
import type { DeckFile } from '../../content/types';
import { db } from '../../db/db';
import { fmt, t } from '../../i18n';
import { studyDayKey, studyDayStart } from '../../lib/date';
import { prefersReducedMotion } from '../../lib/motionPrefs';
import { DrPaw } from '../../mascot/DrPaw';
import { Page } from '../../ui/Page';
import { ACHIEVEMENTS, displayedStreak } from '../gamification/engine';
import { useProfile } from '../gamification/useProfile';
import { ColumnChart } from './charts/ColumnChart';
import { DataTable } from './charts/DataTable';
import { longDay } from './charts/format';
import { HeatCalendar } from './charts/HeatCalendar';
import {
  calendarWeeks,
  forecast,
  reviewsByDay,
  sectionProgress,
  STATE_ORDER,
  stateCounts,
  studyMinutes,
  trueRetention,
} from './statsData';
import styles from './StatsScreen.module.css';

const WEEKS = 17;
const ICONS: Record<(typeof ACHIEVEMENTS)[number], string> = {
  'first-card': '🐾',
  'cards-10': '📚',
  'cards-100': '🧠',
  'cards-500': '🏅',
  'streak-7': '🔥',
  'streak-30': '🌟',
  'run-20': '🎯',
  'night-owl': '🦉',
  'early-bird': '🌅',
  'deck-seen': '👀',
  'section-mastered': '🎓',
};
const dateFmt = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const pct = (x: number) => `${Math.round(x * 100)} %`;

export default function StatsScreen() {
  const { settings } = useSettings();
  const profile = useProfile();
  const [deck, setDeck] = useState<DeckFile | null>(null);
  useEffect(() => {
    void loadDeck(DEFAULT_DECK_ID).then(setDeck);
  }, []);

  const todayKey = studyDayKey();
  const logs = useLiveQuery(() => {
    const from = studyDayStart();
    from.setDate(from.getDate() - WEEKS * 7);
    return db.revlog.where('review').aboveOrEqual(from).toArray();
  }, [todayKey]);
  const rows = useLiveQuery(
    () => db.progress.where('deckId').equals(DEFAULT_DECK_ID).toArray(),
    [],
  );

  const data = useMemo(() => {
    if (!logs || !rows || !deck) return null;
    const now = new Date();
    const items = deckItems(deck);
    const progress = new Map(rows.map((r) => [r.itemId, r]));
    const last30 = reviewsByDay(logs, now, 30);
    const from30 = last30[0]?.key ?? todayKey;
    const logs30 = logs.filter((l) => studyDayKey(new Date(l.review)) >= from30);
    const byDay = new Map(reviewsByDay(logs, now, WEEKS * 7).map((d) => [d.key, d.count]));
    return {
      last30,
      total30: logs30.length,
      minutes30: studyMinutes(logs30),
      today: byDay.get(todayKey) ?? 0,
      retention: trueRetention(logs, now, 30),
      forecast: forecast(rows, now, 14),
      states: stateCounts(
        items.map((i) => i.itemId),
        progress,
      ),
      totalItems: items.length,
      sections: sectionProgress(deck.sections, items, progress),
      weeks: calendarWeeks(byDay, now, WEEKS),
      studyDays: [...byDay.values()].filter((n) => n > 0).length,
      everStudied: logs.length > 0 || rows.length > 0,
    };
  }, [logs, rows, deck, todayKey]);

  const unlocked = ACHIEVEMENTS.filter((a) => profile.achievements[a]).length;
  const streak = displayedStreak(profile, todayKey);

  if (!data) return <Page title={t.stats.title}>{null}</Page>;

  const peak = data.last30.reduce(
    (a, d) => (d.count > a.count ? d : a),
    data.last30[0] ?? { key: todayKey, count: 0 },
  );
  const maxState = Math.max(1, ...STATE_ORDER.map((s) => data.states[s]));
  const sectionTitle = new Map(deck?.sections.map((s) => [s.id, s.title]));

  return (
    <Page title={t.stats.title}>
      {!data.everStudied && (
        <div className={styles.empty}>
          <DrPaw
            state="curious"
            size={96}
            animated={settings.mascotAnimated && !prefersReducedMotion()}
          />
          <p>{t.stats.empty}</p>
          <Link className={styles.emptyCta} to="/review">
            {t.stats.startNow}
          </Link>
        </div>
      )}

      {data.everStudied && (
        <>
          <ul className={styles.kpis}>
            <li className={styles.tile}>
              <span className={styles.tileLabel}>{t.stats.today}</span>
              <span className={styles.tileValue}>{data.today}</span>
              <span className={styles.tileSub}>{t.stats.reviewsUnit}</span>
            </li>
            <li className={styles.tile}>
              <span className={styles.tileLabel}>{t.stats.retention}</span>
              <span className={styles.tileValue}>
                {data.retention.rate === null ? '—' : pct(data.retention.rate)}
              </span>
              <span className={styles.tileSub}>
                {data.retention.rate === null
                  ? t.stats.retentionNone
                  : fmt(t.stats.retentionTarget, { n: Math.round(settings.retention * 100) })}
              </span>
            </li>
            <li className={styles.tile}>
              <span className={styles.tileLabel}>{t.stats.streak}</span>
              <span className={styles.tileValue}>
                {streak} {t.home.days}
              </span>
              <span className={styles.tileSub}>
                {fmt(t.stats.streakBest, { n: profile.bestStreak })}
              </span>
            </li>
            <li className={styles.tile}>
              <span className={styles.tileLabel}>{t.stats.time}</span>
              <span className={styles.tileValue}>
                {fmt(t.stats.minutes, { n: data.minutes30 })}
              </span>
              <span className={styles.tileSub}>
                {data.total30} {t.stats.reviewsUnit}
              </span>
            </li>
          </ul>

          <section className={styles.card} aria-labelledby="st-30">
            <h2 id="st-30" className={styles.h2}>
              {t.stats.reviews30}
            </h2>
            <ColumnChart
              data={data.last30}
              label={t.stats.reviews30}
              tooltip={t.stats.tooltipReviews}
              summary={fmt(t.stats.reviews30Summary, {
                total: data.total30,
                max: peak.count,
                day: longDay(peak.key),
              })}
            />
            <DataTable rows={data.last30} valueLabel={t.stats.countCol} />
          </section>

          <section className={styles.card} aria-labelledby="st-fc">
            <h2 id="st-fc" className={styles.h2}>
              {t.stats.forecast}
            </h2>
            <ColumnChart
              data={data.forecast}
              label={t.stats.forecast}
              tooltip={t.stats.tooltipDue}
              summary={fmt(t.stats.forecastSummary, {
                total: data.forecast.reduce((s, d) => s + d.count, 0),
                today: data.forecast[0]?.count ?? 0,
              })}
            />
            <DataTable rows={data.forecast} valueLabel={t.stats.dueCol} />
          </section>

          <section className={styles.card} aria-labelledby="st-cal">
            <h2 id="st-cal" className={styles.h2}>
              {t.stats.calendar}
            </h2>
            <HeatCalendar
              weeks={data.weeks}
              summary={fmt(t.stats.calendarSummary, { weeks: WEEKS, days: data.studyDays })}
            />
          </section>
        </>
      )}

      <section className={styles.card} aria-labelledby="st-states">
        <h2 id="st-states" className={styles.h2}>
          {t.stats.states}
        </h2>
        <ul className={styles.bars}>
          {STATE_ORDER.map((s) => (
            <li key={s} className={styles.barRow}>
              <span className={styles.barName}>{t.stats.stateNames[s]}</span>
              <span className={styles.barTrack}>
                {data.states[s] > 0 && (
                  <span
                    className={styles.bar}
                    style={{ inlineSize: `${(data.states[s] / maxState) * 100}%` }}
                  />
                )}
                <span className={styles.barValue}>{data.states[s]}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.card} aria-labelledby="st-sec">
        <h2 id="st-sec" className={styles.h2}>
          {t.stats.sections}
        </h2>
        <p className={styles.legend} aria-hidden>
          <span>
            <i className={styles.swMastered} /> {t.stats.masteredLegend}
          </span>
          <span>
            <i className={styles.swSeen} /> {t.stats.seenLegend}
          </span>
        </p>
        <ul className={styles.meters}>
          {data.sections.map((s) => (
            <li
              key={s.id}
              className={styles.meter}
              aria-label={`${sectionTitle.get(s.id) ?? s.id} : ${fmt(t.stats.sectionValue, { ...s })}`}
            >
              <span className={styles.meterHead} aria-hidden>
                <span>{sectionTitle.get(s.id) ?? s.id}</span>
                <span className={styles.meterFig}>
                  {s.seen}/{s.total}
                </span>
              </span>
              <span className={styles.meterTrack} aria-hidden>
                {s.mastered > 0 && (
                  <span
                    className={styles.meterMastered}
                    style={{ flexBasis: `${(s.mastered / s.total) * 100}%` }}
                  />
                )}
                {s.seen - s.mastered > 0 && (
                  <span
                    className={styles.meterSeen}
                    style={{ flexBasis: `${((s.seen - s.mastered) / s.total) * 100}%` }}
                  />
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.card} aria-labelledby="st-ach">
        <h2 id="st-ach" className={styles.h2}>
          {t.stats.achievements}
          <span className={styles.h2Sub}>
            {fmt(t.stats.achievementsCount, { n: unlocked, total: ACHIEVEMENTS.length })}
          </span>
        </h2>
        <ul className={styles.badges}>
          {ACHIEVEMENTS.map((a) => {
            const at = profile.achievements[a];
            return (
              <li key={a} className={styles.badge} data-locked={!at || undefined}>
                <span className={styles.badgeIcon} aria-hidden>
                  {at ? ICONS[a] : '🔒'}
                </span>
                <span className={styles.badgeName}>{t.achievements[a]}</span>
                <span className={styles.badgeHint}>
                  {at
                    ? fmt(t.stats.unlockedOn, { date: dateFmt.format(new Date(at)) })
                    : t.stats.hints[a]}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </Page>
  );
}
