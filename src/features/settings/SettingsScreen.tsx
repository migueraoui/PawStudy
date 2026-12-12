import { useId } from 'react';
import { Link } from 'react-router';
import { applyUpdate, usePwaState } from '../../app/pwaUpdate';
import { useSettings } from '../../app/settingsContext';
import { LogoMark } from '../../brand/Logo';
import { AccountCard } from '../account/AccountCard';
import type { ThemeId, TransitionsLevel } from '../../db/types';
import { fmt, t } from '../../i18n';
import { prefersReducedMotion } from '../../lib/motionPrefs';
import { browserName, isSamsungInternet, isTwa } from '../../lib/twa';
import { THEMES } from '../../theme/themeMeta';
import { Button } from '../../ui/Button';
import { Page } from '../../ui/Page';
import { NumberRow, StepsRow, SwitchRow } from './fields';
import { APK_URL, RemindersSection } from './RemindersSection';
import styles from './SettingsScreen.module.css';

const TRANSITIONS: { id: TransitionsLevel; label: string; hint: string }[] = [
  { id: 'full', label: t.settings.transitionsFull, hint: t.settings.transitionsFullHint },
  { id: 'short', label: t.settings.transitionsShort, hint: t.settings.transitionsShortHint },
  { id: 'off', label: t.settings.transitionsOff, hint: t.settings.transitionsOffHint },
];

/** Where the app runs, e.g. « Application Android · Chrome 143 »: helps tell what a phone uses. */
function runningIn(): string {
  const browser = browserName() ?? '?';
  return isTwa()
    ? `${t.settings.inAndroidApp} · ${browser}`
    : fmt(t.settings.inBrowser, { browser });
}

export default function SettingsScreen() {
  const { settings, update } = useSettings();
  const pwa = usePwaState();
  const retentionId = useId();
  const systemReduced = prefersReducedMotion();

  const chooseTheme = (theme: ThemeId) => void update({ theme });

  return (
    <Page title={t.settings.title}>
      <section className={styles.section} aria-labelledby="account">
        <h2 id="account" className={styles.heading}>
          {t.account.heading}
        </h2>
        <AccountCard />
      </section>

      <section className={styles.section} aria-labelledby="appearance">
        <h2 id="appearance" className={styles.heading}>
          {t.settings.appearance}
        </h2>
        <fieldset className={styles.themes}>
          <legend className={styles.legend}>{t.settings.theme}</legend>
          {THEMES.map((id) => (
            <label key={id} className={styles.themeOption} data-theme={id}>
              <input
                type="radio"
                name="theme"
                value={id}
                className="visually-hidden"
                checked={settings.theme === id}
                onChange={() => chooseTheme(id)}
              />
              <span className={styles.preview} aria-hidden>
                <span className={styles.miniCard}>
                  <span className={styles.miniLine} />
                  <span className={`${styles.miniLine} ${styles.short}`} />
                </span>
                <LogoMark size={36} />
              </span>
              <span className={styles.themeName}>{t.themes[id]}</span>
            </label>
          ))}
        </fieldset>
        {isSamsungInternet() && (
          <p className={styles.note}>
            {t.settings.samsungDark}{' '}
            <a href={APK_URL} download>
              {t.settings.androidAppDownload}
            </a>
          </p>
        )}
      </section>

      <section className={styles.section} aria-labelledby="study">
        <h2 id="study" className={styles.heading}>
          {t.settings.study}
        </h2>
        <NumberRow
          key={`new-${settings.newPerDay}`}
          label={t.settings.newPerDay}
          value={settings.newPerDay}
          min={0}
          max={100}
          onCommit={(v) => void update({ newPerDay: v })}
        />
        <NumberRow
          key={`rev-${settings.maxReviewsPerDay}`}
          label={t.settings.maxReviews}
          value={settings.maxReviewsPerDay}
          min={10}
          max={999}
          step={10}
          onCommit={(v) => void update({ maxReviewsPerDay: v })}
        />
        <div className={`${styles.row} ${styles.rowStack}`}>
          <label htmlFor={retentionId} className={styles.rowLabel}>
            <span className={styles.rowTitle}>
              {t.settings.retention}
              <output htmlFor={retentionId} className={styles.value}>
                {Math.round(settings.retention * 100)} %
              </output>
            </span>
            <span id={`${retentionId}-hint`} className={styles.hint}>
              {t.settings.retentionHint}
            </span>
          </label>
          <input
            id={retentionId}
            type="range"
            className={styles.range}
            min={70}
            max={97}
            step={1}
            value={Math.round(settings.retention * 100)}
            aria-describedby={`${retentionId}-hint`}
            aria-valuetext={`${Math.round(settings.retention * 100)} %`}
            onChange={(e) => void update({ retention: Number(e.currentTarget.value) / 100 })}
          />
        </div>
        <StepsRow
          key={`ls-${settings.learningSteps.join(' ')}`}
          label={t.settings.learningSteps}
          value={settings.learningSteps}
          onCommit={(v) => void update({ learningSteps: v })}
        />
        <StepsRow
          key={`rs-${settings.relearningSteps.join(' ')}`}
          label={t.settings.relearningSteps}
          value={settings.relearningSteps}
          onCommit={(v) => void update({ relearningSteps: v })}
        />
      </section>

      <section className={styles.section} aria-labelledby="anim">
        <h2 id="anim" className={styles.heading}>
          {t.settings.animations}
        </h2>
        <fieldset className={styles.choices}>
          <legend className={styles.choicesLegend}>{t.settings.transitions}</legend>
          {TRANSITIONS.map((o) => (
            <label key={o.id} className={styles.choice}>
              <input
                type="radio"
                name="transitions"
                value={o.id}
                checked={settings.transitions === o.id}
                onChange={() => void update({ transitions: o.id })}
              />
              <span className={styles.rowLabel}>
                {o.label}
                <span className={styles.hint}>{o.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <SwitchRow
          label={t.settings.reduceMotion}
          hint={systemReduced ? t.settings.reduceMotionSystem : t.settings.reduceMotionHint}
          checked={settings.reduceMotion}
          onChange={(v) => void update({ reduceMotion: v })}
        />
        <SwitchRow
          label={t.settings.mascotAnimated}
          checked={settings.mascotAnimated}
          onChange={(v) => void update({ mascotAnimated: v })}
        />
        <Link to="/lab" className={`${styles.row} ${styles.linkRow}`}>
          <span className={styles.rowLabel}>
            {t.settings.seeAnimations}
            <span className={styles.hint}>{t.settings.seeAnimationsHint}</span>
          </span>
          <span aria-hidden className={styles.chevron}>
            ›
          </span>
        </Link>
      </section>

      <section className={styles.section} aria-labelledby="feedback">
        <h2 id="feedback" className={styles.heading}>
          {t.settings.feedback}
        </h2>
        <SwitchRow
          label={t.settings.sound}
          hint={t.settings.soundHint}
          checked={settings.sound}
          onChange={(v) => void update({ sound: v })}
        />
        <SwitchRow
          label={t.settings.haptics}
          hint={t.settings.hapticsHint}
          checked={settings.haptics}
          onChange={(v) => void update({ haptics: v })}
        />
      </section>

      <RemindersSection />

      <section className={styles.section} aria-labelledby="about">
        <h2 id="about" className={styles.heading}>
          {t.settings.about}
        </h2>
        <div className={styles.about}>
          <LogoMark size={48} />
          <div>
            <p className={styles.appName}>{t.app.name}</p>
            <p className={styles.hint}>
              {fmt(t.app.version, { version: __APP_VERSION__, build: __APP_BUILD__ })} ·{' '}
              {pwa.needRefresh ? t.pwa.settingsReady : t.pwa.settingsUpToDate}
            </p>
            <p className={styles.hint}>{runningIn()}</p>
            <p className={styles.credits}>{t.app.credits}</p>
          </div>
        </div>
        {pwa.needRefresh && (
          <Button variant="primary" onClick={applyUpdate}>
            {t.pwa.reload}
          </Button>
        )}
        <Button variant="ghost" onClick={() => void update({ hasSeenWelcome: false })}>
          {t.settings.replayIntro}
        </Button>
      </section>
    </Page>
  );
}
