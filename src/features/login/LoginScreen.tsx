import { LogoMark } from '../../brand/Logo';
import { t } from '../../i18n';
import { DrPaw } from '../../mascot/DrPaw';
import { LoginForm } from '../account/LoginForm';
import styles from './LoginScreen.module.css';

/** First screen when nobody is signed in on this phone. */
export default function LoginScreen() {
  return (
    <main className={styles.screen}>
      <div className={styles.brand}>
        <LogoMark size={64} />
        <p className={styles.wordmark}>{t.app.name}</p>
      </div>
      <div className={styles.hero} aria-hidden>
        <DrPaw state="wink" level={2} size={150} />
      </div>
      <section className={styles.card} aria-labelledby="login-title">
        <h1 id="login-title" className={styles.title}>
          {t.account.loginTitle}
        </h1>
        <p className={styles.sub}>{t.account.loginSub}</p>
        <LoginForm />
      </section>
      <p className={styles.credits}>{t.app.credits}</p>
    </main>
  );
}

/** Shown right after signing in on a phone, while the progress comes back from the cloud. */
export function RestoringScreen() {
  return (
    <main className={styles.screen} aria-busy="true">
      <div className={styles.hero} aria-hidden>
        <DrPaw state="thinking" level={2} size={150} />
      </div>
      <p className={styles.restoring} role="status">
        {t.account.restoring}
      </p>
      <div className={styles.bar} aria-hidden>
        <span />
      </div>
    </main>
  );
}
