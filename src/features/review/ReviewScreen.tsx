import { Link } from 'react-router';
import { LogoMark } from '../../brand/Logo';
import { t } from '../../i18n';
import { Page } from '../../ui/Page';
import styles from './ReviewScreen.module.css';

export default function ReviewScreen() {
  return (
    <Page title={t.review.title}>
      <div className={styles.empty}>
        <LogoMark size={72} />
        <p>{t.review.empty}</p>
        <Link to="/">{t.review.backHome}</Link>
      </div>
    </Page>
  );
}
