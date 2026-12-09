import { t } from '../../i18n';
import { BrainIcon, HeartIcon, LungsIcon } from '../../ui/icons';
import { Page } from '../../ui/Page';
import styles from './DecksScreen.module.css';

const MODULES = [
  { id: 'neuro', title: t.modules.neuro, Icon: BrainIcon, soon: false },
  { id: 'cardio', title: t.modules.cardio, Icon: HeartIcon, soon: true },
  { id: 'pneumo', title: t.modules.pneumo, Icon: LungsIcon, soon: true },
] as const;

export default function DecksScreen() {
  return (
    <Page title={t.decks.title}>
      <h2 className={styles.heading}>{t.decks.modules}</h2>
      <ul className={styles.list}>
        {MODULES.map(({ id, title, Icon, soon }) => (
          <li
            key={id}
            className={soon ? `${styles.module} ${styles.soon}` : styles.module}
            aria-disabled={soon || undefined}
          >
            <span className={styles.icon}>
              <Icon />
            </span>
            <span className={styles.title}>{title}</span>
            {soon && <span className={styles.badge}>{t.decks.soon}</span>}
          </li>
        ))}
      </ul>
    </Page>
  );
}
