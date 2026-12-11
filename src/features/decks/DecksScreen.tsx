import { Link } from 'react-router';
import { useCatalog } from '../../content/useContent';
import { t } from '../../i18n';
import { BrainIcon, HeartIcon, LungsIcon } from '../../ui/icons';
import { Page } from '../../ui/Page';
import { ProgressRing } from '../../ui/ProgressRing';
import { useDueCounts } from '../home/useDueCounts';
import styles from './DecksScreen.module.css';

const ICONS = { brain: BrainIcon, heart: HeartIcon, lungs: LungsIcon } as const;

function DeckRow({ deckId, title }: { deckId: string; title: string }) {
  const c = useDueCounts(deckId);
  const ratio = c ? c.seen / Math.max(1, c.total) : 0;
  return (
    <Link to={`/decks/${deckId}`} className={styles.deck}>
      <ProgressRing ratio={ratio} size={44} label={`${Math.round(ratio * 100)} %`} />
      <span className={styles.deckText}>
        <span className={styles.title}>{title}</span>
        {c && (
          <span className={styles.meta}>
            {c.seen}/{c.total} {t.decks.seen} · <b className={styles.dueNew}>{c.new}</b>{' '}
            <b className={styles.dueLearn}>{c.learning}</b>{' '}
            <b className={styles.dueRev}>{c.review}</b>
          </span>
        )}
      </span>
      <span aria-hidden className={styles.chev}>
        ›
      </span>
    </Link>
  );
}

export default function DecksScreen() {
  const modules = [...useCatalog().modules].sort((a, b) => a.order - b.order);
  return (
    <Page title={t.decks.title}>
      <ul className={styles.list}>
        {modules.map((mod) => {
          const Icon = ICONS[mod.icon];
          return (
            <li
              key={mod.id}
              className={mod.comingSoon ? `${styles.module} ${styles.soon}` : styles.module}
              aria-disabled={mod.comingSoon || undefined}
            >
              <div className={styles.moduleHead}>
                <span className={styles.icon}>
                  <Icon />
                </span>
                <h2 className={styles.moduleTitle}>{mod.title}</h2>
                {mod.comingSoon && <span className={styles.badge}>{t.decks.soon}</span>}
              </div>
              {mod.decks.map((d) => (
                <DeckRow key={d.id} deckId={d.id} title={d.title} />
              ))}
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
