import { useId, useState, type FormEvent } from 'react';
import { OFFLINE, useCloud } from '../../cloud/cloudContext';
import { setProfileName } from '../../db/profile';
import { fmt, t } from '../../i18n';
import { Button } from '../../ui/Button';
import { LogoutButton } from './LogoutButton';
import { useProfileName } from './useProfileName';
import styles from './account.module.css';

const A = t.account;

function syncLine(lastSyncAt: number | null): string {
  if (!lastSyncAt) return A.never;
  const d = new Date(lastSyncAt);
  const sameDay = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const day = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  return fmt(A.synced, { time: sameDay ? time : `${day} ${time}` });
}

/** Réglages → Compte: name, e-mail, last save, « Sauvegarder maintenant », logout. */
export function AccountCard() {
  const cloud = useCloud();
  const name = useProfileName();
  const nameId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const status = cloud.syncing
    ? A.syncing
    : cloud.syncError === OFFLINE
      ? A.offline
      : cloud.syncError
        ? fmt(A.syncError, { reason: cloud.syncError })
        : syncLine(cloud.lastSyncAt);

  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft?.trim()) return;
    await setProfileName(draft);
    setDraft(null);
    setSaved(true);
  };

  return (
    <div className={styles.panel}>
      <div className={styles.who}>
        <span className={styles.avatar} aria-hidden>
          {(name[0] ?? cloud.user?.email?.[0] ?? '?').toUpperCase()}
        </span>
        <span className={styles.whoText}>
          <strong className={styles.name}>{name}</strong>
          <span className={styles.email}>{cloud.user?.email}</span>
        </span>
      </div>

      {draft === null ? (
        <Button
          variant="ghost"
          className={styles.editName}
          onClick={() => {
            setSaved(false);
            setDraft(name);
          }}
        >
          ✏️ {A.nameEdit}
        </Button>
      ) : (
        <form className={styles.nameForm} onSubmit={(e) => void saveName(e)}>
          <label htmlFor={nameId} className={styles.label}>
            {A.nameLabel}
          </label>
          <input
            id={nameId}
            className={styles.input}
            autoComplete="given-name"
            maxLength={40}
            required
            value={draft}
            onChange={(e) => setDraft(e.currentTarget.value)}
          />
          <div className={styles.row}>
            <Button type="submit">{A.nameSave}</Button>
            <Button variant="ghost" onClick={() => setDraft(null)}>
              {A.cancel}
            </Button>
          </div>
        </form>
      )}
      {saved && (
        <p className={styles.info} role="status">
          {A.nameSaved}
        </p>
      )}

      <p className={styles.status} data-error={!!cloud.syncError}>
        ☁️ {status}
      </p>
      <div className={styles.row}>
        <Button variant="secondary" disabled={cloud.syncing} onClick={() => void cloud.syncNow()}>
          {A.syncNow}
        </Button>
        <LogoutButton />
      </div>
    </div>
  );
}
