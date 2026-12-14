import { Link, useParams } from 'react-router';
import { State } from 'ts-fsrs';
import { useLiveQuery } from 'dexie-react-hooks';

import { deckItems } from '../../content/items';
import { findDeckEntry } from '../../content/loader';
import { useCatalog } from '../../content/useContent';
import { db } from '../../db/db';
import { t } from '../../i18n';
import { Page } from '../../ui/Page';
import { ProgressRing } from '../../ui/ProgressRing';
import { BossCard } from '../boss/BossCard';
import { courseCaption } from '../catalog/parts';
import { isMastered } from '../gamification/engine';
import { useDueCounts } from '../home/useDueCounts';
import styles from './DeckScreen.module.css';

export default function DeckScreen() {
  const { deckId = '' } = useParams();
  const entry = findDeckEntry(useCatalog(), deckId);
  const counts = useDueCounts(deckId);
  const deck = counts?.deck ?? null;

  const perSection = useLiveQuery(async () => {
    if (!deck) return null;
    const rows = await db.progress.where('deckId').equals(deckId).toArray();
    const seen = new Set(rows.filter((r) => r.state !== State.New).map((r) => r.itemId));
    const mature = new Set(rows.filter(isMastered).map((r) => r.itemId));
    const items = deckItems(deck);
    return Object.fromEntries(
      deck.sections.map((s) => {
        const list = items.filter((i) => i.section === s.id);
        return [
          s.id,
          {
            total: list.length,
            seen: list.filter((i) => seen.has(i.itemId)).length,
            mature: list.filter((i) => mature.has(i.itemId)).length,
          },
        ];
      }),
    );
  }, [deck, deckId]);

  if (!entry) return <Page title={t.decks.title}>{t.decks.notFound}</Page>;

  return (
    <Page
      title={entry.deck.title}
      back={{ to: `/decks/m/${entry.module.id}`, label: courseCaption(entry.module, entry.deck) }}
    >
      <div className={styles.actionsTop}>
        <Link className={styles.primary} to={`/review?deck=${deckId}`}>
          {t.decks.studyAll}
        </Link>
        <Link className={styles.secondary} to={`/review?deck=${deckId}&mode=cram`}>
          {t.decks.cramAll}
        </Link>
        <Link className={styles.secondary} to={`/decks/${deckId}/browse`}>
          {t.decks.browse}
        </Link>
      </div>
      <BossCard deckId={deckId} counts={counts} />
      <ul className={styles.sections}>
        {deck?.sections.map((s) => {
          const p = perSection?.[s.id];
          const ratio = p ? p.seen / Math.max(1, p.total) : 0;
          return (
            <li key={s.id} className={styles.section}>
              <ProgressRing ratio={ratio} size={48} label={`${Math.round(ratio * 100)}%`} />
              <div className={styles.sectionText}>
                <h2>{s.title}</h2>
                {p && (
                  <p>
                    {p.total} {t.decks.cards} · {p.seen} {t.decks.seen} · {p.mature}{' '}
                    {t.decks.mature}
                  </p>
                )}
                <div className={styles.sectionActions}>
                  <Link to={`/review?deck=${deckId}&section=${s.id}`}>{t.decks.study}</Link>
                  <Link to={`/review?deck=${deckId}&section=${s.id}&mode=cram`}>
                    {t.decks.cram}
                  </Link>
                  <Link to={`/decks/${deckId}/browse?section=${s.id}`}>{t.decks.browse}</Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
