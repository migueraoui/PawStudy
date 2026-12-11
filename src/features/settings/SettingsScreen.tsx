import { useCallback, useId, useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useSettings } from '../../app/settingsContext';
import { LogoMark } from '../../brand/Logo';
import { useCloud } from '../../cloud/cloudContext';
import { AccountPanel } from '../account/AccountPanel';
import {
  backupFileName,
  BackupError,
  exportBackup,
  importBackup,
  parseBackup,
  resetProgress,
  type BackupFile,
} from '../../db/backup';
import type { ThemeId, TransitionsLevel } from '../../db/types';
import { fmt, t } from '../../i18n';
import { prefersReducedMotion } from '../../lib/motionPrefs';
import { THEMES } from '../../theme/resolveTheme';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Page } from '../../ui/Page';
import { Toast, type ToastData } from '../../ui/Toast';
import { NumberRow, StepsRow, SwitchRow } from './fields';
import styles from './SettingsScreen.module.css';

const TRANSITIONS: { id: TransitionsLevel; label: string; hint: string }[] = [
  { id: 'full', label: t.settings.transitionsFull, hint: t.settings.transitionsFullHint },
  { id: 'short', label: t.settings.transitionsShort, hint: t.settings.transitionsShortHint },
  { id: 'off', label: t.settings.transitionsOff, hint: t.settings.transitionsOffHint },
];
const dateFmt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' });

export default function SettingsScreen() {
  const { settings, update } = useSettings();
  const navigate = useNavigate();
  const retentionId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [pendingImport, setPendingImport] = useState<BackupFile | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const cloud = useCloud();
  const signedIn = cloud.status === 'signedIn';
  const closeToast = useCallback(() => setToast(null), []);
  const say = (message: string) => setToast({ id: Date.now(), message });
  const systemReduced = prefersReducedMotion();

  const chooseTheme = (theme: ThemeId) => void update({ theme, followSystem: false });

  async function doExport() {
    const data = await exportBackup(undefined, __APP_VERSION__);
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFileName();
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say(t.settings.exported);
  }

  async function pickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    try {
      setPendingImport(parseBackup(await file.text()));
    } catch (err) {
      say(
        fmt(t.settings.importError, {
          reason: err instanceof BackupError ? err.message : 'erreur inconnue',
        }),
      );
    }
  }

  async function confirmImport() {
    if (!pendingImport) return;
    const b = pendingImport;
    setPendingImport(null);
    try {
      await importBackup(b);
      if (signedIn) await cloud.replaceRemote();
      say(t.settings.imported);
    } catch {
      say(fmt(t.settings.importError, { reason: 'écriture impossible' }));
    }
  }

  async function doReset() {
    setConfirmReset(false);
    await resetProgress();
    if (signedIn) {
      try {
        await cloud.replaceRemote();
      } catch (e) {
        say(fmt(t.account.syncError, { reason: (e as Error).message }));
        return;
      }
    }
    say(t.settings.resetDone);
  }

  return (
    <Page title={t.settings.title}>
      <section className={styles.section} aria-labelledby="account">
        <h2 id="account" className={styles.heading}>
          {t.account.heading}
        </h2>
        <AccountPanel />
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
        <SwitchRow
          label={t.settings.followSystem}
          hint={t.settings.followSystemHint}
          checked={settings.followSystem}
          onChange={(v) => void update({ followSystem: v })}
        />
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

      <section className={styles.section} aria-labelledby="backup">
        <h2 id="backup" className={styles.heading}>
          {t.settings.backup}
        </h2>
        <p className={styles.hint}>{t.settings.backupHint}</p>
        <div className={styles.buttons}>
          <Button variant="secondary" onClick={() => void doExport()}>
            {t.settings.export}
          </Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            {t.settings.import}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => void pickFile(e)}
          />
        </div>
      </section>

      <section className={styles.section} aria-labelledby="danger">
        <h2 id="danger" className={styles.heading}>
          {t.settings.danger}
        </h2>
        <div className={`${styles.row} ${styles.rowStack} ${styles.dangerRow}`}>
          <span className={styles.rowLabel}>
            {t.settings.reset}
            <span className={styles.hint}>{t.settings.resetHint}</span>
          </span>
          <Button className={styles.dangerBtn} onClick={() => setConfirmReset(true)}>
            {t.settings.reset}
          </Button>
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
        <Button variant="ghost" onClick={() => void navigate('/welcome')}>
          {t.settings.replayIntro}
        </Button>
      </section>

      {pendingImport && (
        <ConfirmDialog
          title={t.settings.importTitle}
          confirmLabel={t.settings.importConfirm}
          cancelLabel={t.settings.cancel}
          danger
          onConfirm={() => void confirmImport()}
          onCancel={() => setPendingImport(null)}
        >
          <p>
            {fmt(t.settings.importBody, {
              n: pendingImport.data.revlog.length,
              date: pendingImport.exportedAt
                ? dateFmt.format(new Date(pendingImport.exportedAt))
                : '?',
            })}
          </p>
        </ConfirmDialog>
      )}
      {confirmReset && (
        <ConfirmDialog
          title={t.settings.resetTitle}
          confirmLabel={t.settings.resetConfirm}
          cancelLabel={t.settings.cancel}
          danger
          onConfirm={() => void doReset()}
          onCancel={() => setConfirmReset(false)}
        >
          <p>{t.settings.resetBody}</p>
          {signedIn && <p>{t.account.resetCloudNote}</p>}
        </ConfirmDialog>
      )}
      <Toast toast={toast} onClose={closeToast} />
    </Page>
  );
}
