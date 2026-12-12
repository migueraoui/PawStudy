import { useEffect, useState } from 'react';
import { useCloud } from '../../cloud/cloudContext';
import { fmt, t } from '../../i18n';
import { isAndroid, isTwa } from '../../lib/twa';
import {
  REMINDER_HOUR,
  disablePush,
  enablePush,
  pushState,
  type PushState,
} from '../../notifications/push';
import buttonStyles from '../../ui/Button.module.css';
import { SwitchRow } from './fields';
import styles from './SettingsScreen.module.css';

/** The Android app (Trusted Web Activity): a GitHub release asset, updated on each deploy. */
export const APK_URL =
  'https://github.com/migueraoui/PawStudy/releases/download/android/PawStudy.apk';

/** « Rappels »: the daily revision notification for this phone. */
export function RemindersSection() {
  const { push } = useCloud();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let live = true;
    void pushState().then((s) => {
      if (live) setState(s);
    });
    return () => {
      live = false;
    };
  }, []);

  const toggle = async (on: boolean) => {
    if (!push) return;
    setBusy(true);
    setError(false);
    try {
      setState(on ? await enablePush(push) : await disablePush(push));
    } catch (e) {
      console.warn('[push]', e);
      setError(true);
      setState(await pushState());
    } finally {
      setBusy(false);
    }
  };

  const showApp = isAndroid() && !isTwa();
  let note: string | null = null;
  if (state === 'denied') note = t.settings.reminderDenied;
  else if (state === 'unsupported') note = t.settings.reminderUnsupported;
  else if (error) note = t.settings.reminderError;

  return (
    <section className={styles.section} aria-labelledby="reminders">
      <h2 id="reminders" className={styles.heading}>
        {t.settings.reminders}
      </h2>
      <SwitchRow
        label={t.settings.dailyReminder}
        hint={fmt(t.settings.dailyReminderHint, { hour: REMINDER_HOUR })}
        checked={state === 'on'}
        disabled={busy || !push || state === null || state === 'unsupported' || state === 'denied'}
        onChange={(v) => void toggle(v)}
      />
      {note && (
        <p className={styles.note} role="status">
          {note}
        </p>
      )}
      {showApp && (
        <div className={styles.appRow}>
          <p className={styles.rowLabel}>
            {t.settings.androidApp}
            <span className={styles.hint}>{t.settings.androidAppHint}</span>
          </p>
          <a className={`${buttonStyles.button} ${buttonStyles.secondary}`} href={APK_URL} download>
            {t.settings.androidAppDownload}
          </a>
        </div>
      )}
    </section>
  );
}
