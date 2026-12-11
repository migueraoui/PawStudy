import { useId, useRef, useState, type FormEvent } from 'react';
import { OFFLINE, useCloud } from '../../cloud/cloudContext';
import { fmt, t } from '../../i18n';
import { Button } from '../../ui/Button';
import { GoogleMark } from './GoogleMark';
import styles from './account.module.css';

const A = t.account;

/** Google button first; e-mail and password behind « Continuer avec un e-mail ». */
export function LoginForm() {
  const cloud = useCloud();
  const emailId = useId();
  const pwId = useId();
  const [showEmail, setShowEmail] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // set by the button that submitted the form (read synchronously in onSubmit)
  const mode = useRef<'signin' | 'signup'>('signin');
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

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
    void run(() =>
      mode.current === 'signup'
        ? cloud.signUpEmail(email, password)
        : cloud.signInEmail(email, password),
    );
  };

  return (
    <div className={styles.login}>
      {cloud.syncError === OFFLINE && !error && (
        <p className={styles.error} role="alert">
          {A.loginOffline}
        </p>
      )}
      <Button
        block
        disabled={busy}
        className={styles.google}
        onClick={() => void run(cloud.signInGoogle)}
      >
        <span className={styles.gBadge}>
          <GoogleMark />
        </span>
        {A.google}
      </Button>

      {!showEmail ? (
        <Button variant="ghost" block onClick={() => setShowEmail(true)}>
          {A.useEmail}
        </Button>
      ) : (
        <>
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
              autoComplete={signup ? 'new-password' : 'current-password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.currentTarget.value)}
            />
            <div className={styles.row}>
              <Button
                type="submit"
                disabled={busy}
                onClick={() => {
                  mode.current = 'signin';
                  setSignup(false);
                }}
              >
                {A.signIn}
              </Button>
              <Button
                type="submit"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  mode.current = 'signup';
                  setSignup(true);
                }}
              >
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
                void run(
                  () => cloud.resetPassword(email),
                  fmt(A.resetSent, { email: email.trim() }),
                );
              }}
            >
              {A.forgot}
            </Button>
          </form>
        </>
      )}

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
    </div>
  );
}
