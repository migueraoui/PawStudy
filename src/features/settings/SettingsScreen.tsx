import { useId } from 'react';
import { useSettings } from '../../app/settingsContext';
import { LogoMark } from '../../brand/Logo';
import type { ThemeId } from '../../db/types';
import { fmt, t } from '../../i18n';
import { Page } from '../../ui/Page';
import { THEMES } from '../../theme/resolveTheme';
import styles from './SettingsScreen.module.css';

export default function SettingsScreen() {
  const { settings, update } = useSettings();
  const followId = useId();
  const hintId = useId();

  const chooseTheme = (theme: ThemeId) => void update({ theme, followSystem: false });

  return (
    <Page title={t.settings.title}>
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
                checked={!settings.followSystem && settings.theme === id}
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

        <div className={styles.row}>
          <label htmlFor={followId} className={styles.rowLabel}>
            {t.settings.followSystem}
            <span id={hintId} className={styles.hint}>
              {t.settings.followSystemHint}
            </span>
          </label>
          <input
            id={followId}
            type="checkbox"
            role="switch"
            className={styles.switch}
            aria-describedby={hintId}
            checked={settings.followSystem}
            onChange={(e) => void update({ followSystem: e.currentTarget.checked })}
          />
        </div>
      </section>

      <section className={styles.section} aria-labelledby="about">
        <h2 id="about" className={styles.heading}>
          {t.settings.about}
        </h2>
        <div className={styles.about}>
          <LogoMark size={48} />
          <div>
            <p className={styles.appName}>{t.app.name}</p>
            <p className={styles.hint}>{fmt(t.app.version, { version: __APP_VERSION__ })}</p>
            <p className={styles.credits}>{t.app.credits}</p>
          </div>
        </div>
      </section>
    </Page>
  );
}
