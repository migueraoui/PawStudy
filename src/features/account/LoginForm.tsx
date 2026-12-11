import { useState } from 'react';
import { OFFLINE, useCloud } from '../../cloud/cloudContext';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { GoogleMark } from './GoogleMark';
import styles from './account.module.css';

const A = t.account;

/** Sign-in is Google only: one button, and a clear message when it fails. */
export function LoginForm() {
  const cloud = useCloud();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const signIn = async () => {
    setBusy(true);
    setError('');
    try {
      await cloud.signInGoogle();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.login}>
      {cloud.syncError === OFFLINE && !error && (
        <p className={styles.error} role="alert">
          {A.loginOffline}
        </p>
      )}
      <Button block disabled={busy} className={styles.google} onClick={() => void signIn()}>
        <span className={styles.gBadge}>
          <GoogleMark />
        </span>
        {busy ? A.loading : A.google}
      </Button>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
