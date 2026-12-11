import { useEffect, useId, useState, type FormEvent } from 'react';
import { OFFLINE, useCloud } from '../../cloud/cloudContext';
import { fmt, t } from '../../i18n';
import { Button } from '../../ui/Button';
import styles from './AccountPanel.module.css';

const A = t.account;

function syncLine(lastSyncAt: number | null): string {
  if (!lastSyncAt) return A.never;
  const d = new Date(lastSyncAt);
  const sameDay = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return fmt(A.synced, {
    time: sameDay
      ? time
      : `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} ${time}`,
  });
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"
      />
      <path
        fill="#FBBC05"
        d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6.1z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.2-8.5 2.2-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"
      />
    </svg>
  );
}

/** Sign in / account status. Used in Réglages and on the welcome screen. */
export function AccountPanel() {
  const cloud = useCloud();
  const emailId = useId();
  const pwId = useId();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const { enable } = cloud;
  useEffect(() => {
    enable();
  }, [enable]);

  const run = async (fn: () => Promise<void>, done?: string) => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      await fn();
      if (done) setInfo(done);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
    void run(() =>
      action === 'signup' ? cloud.signUpEmail(email, password) : cloud.signInEmail(email, password),
    );
  };

  if (cloud.status === 'off' || cloud.status === 'loading') {
    return (
      <div className={styles.panel} aria-busy="true">
        <p className={styles.muted}>{A.loading}</p>
      </div>
    );
  }

  if (cloud.status === 'signedIn' && cloud.user) {
    const who = cloud.user.email ?? cloud.user.name ?? '';
    const status = cloud.syncing
      ? A.syncing
      : cloud.syncError === OFFLINE
        ? A.offline
        : cloud.syncError
          ? fmt(A.syncError, { reason: cloud.syncError })
          : syncLine(cloud.lastSyncAt);
    return (
      <div className={styles.panel}>
        <div className={styles.who}>
          <span className={styles.avatar} aria-hidden>
            {(who[0] ?? '?').toUpperCase()}
          </span>
          <span className={styles.whoText}>
            <strong className={styles.email}>{who}</strong>
            <span className={styles.on}>☁️ {A.cloudOn}</span>
          </span>
        </div>
        <p
          className={styles.status}
          role="status"
          aria-live="polite"
          data-error={!!cloud.syncError}
        >
          {status}
        </p>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.row}>
          <Button variant="secondary" disabled={cloud.syncing} onClick={() => void cloud.syncNow()}>
            {A.syncNow}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => void run(cloud.signOut)}>
            {A.signOut}
          </Button>
        </div>
        <p className={styles.muted}>{A.signOutNote}</p>
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      <p className={styles.muted}>{A.pitch}</p>
      <Button
        variant="secondary"
        block
        disabled={busy}
        className={styles.google}
        onClick={() => void run(cloud.signInGoogle)}
      >
        <GoogleMark />
        {A.google}
      </Button>
      <p className={styles.or}>
        <span>{A.or}</span>
      </p>
      <form className={styles.form} onSubmit={submit}>
        <label htmlFor={emailId} className={styles.label}>
          {A.email}
        </label>
        <input
          id={emailId}
          className={styles.input}
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          required
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
        />
        <label htmlFor={pwId} className={styles.label}>
          {A.password}
        </label>
        <input
          id={pwId}
          className={styles.input}
          type="password"
          autoComplete="current-password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
        />
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {info && (
          <p className={styles.info} role="status">
            {info}
          </p>
        )}
        <div className={styles.row}>
          <Button type="submit" name="action" value="signin" disabled={busy}>
            {A.signIn}
          </Button>
          <Button type="submit" name="action" value="signup" variant="secondary" disabled={busy}>
            {A.signUp}
          </Button>
        </div>
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => {
            if (!email.trim()) {
              setError(A.needEmail);
              return;
            }
            void run(() => cloud.resetPassword(email), fmt(A.resetSent, { email: email.trim() }));
          }}
        >
          {A.forgot}
        </Button>
      </form>
    </div>
  );
}
