import { Link } from 'react-router';
import { LogoMark } from '../../brand/Logo';
import { t } from '../../i18n';
import { Page } from '../../ui/Page';
import card from '../../ui/Card.module.css';
import styles from './HomeScreen.module.css';

function greeting(now = new Date()): string {
  const h = now.getHours();
  return h >= 18 || h < 4 ? t.home.greetingEvening : t.home.greetingMorning;
}

export default function HomeScreen() {
  // Due counts are wired to FSRS in Phase 3. Phase 1 shows the layout with zeros.
  const counts = { new: 0, learning: 0, review: 0 };

  return (
    <Page title={t.nav.home} hideTitle>
      <header className={styles.hero}>
        <LogoMark size={84} className={styles.logo} />
        <p className={styles.hello}>
          {greeting()} <span aria-hidden>👋</span>
        </p>
        <p className={styles.brand}>{t.app.name}</p>
      </header>

      <div className={card.card}>
        <h2 className={styles.cardTitle}>{t.home.today}</h2>
        <dl className={styles.counts}>
          <div>
            <dt>{t.home.newCards}</dt>
            <dd className={styles.new}>{counts.new}</dd>
          </div>
          <div>
            <dt>{t.home.learning}</dt>
            <dd className={styles.learning}>{counts.learning}</dd>
          </div>
          <div>
            <dt>{t.home.reviews}</dt>
            <dd className={styles.review}>{counts.review}</dd>
          </div>
        </dl>
        <p className={styles.note}>{t.home.phaseNote}</p>
      </div>

      <Link to="/review" className={styles.cta}>
        {t.home.reviewNow}
      </Link>
    </Page>
  );
}
