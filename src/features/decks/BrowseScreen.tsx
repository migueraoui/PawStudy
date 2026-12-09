import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { deckItems, itemText } from '../../content/items';
import { loadDeck } from '../../content/loader';
import type { DeckFile } from '../../content/types';
import { t } from '../../i18n';
import { Markdown } from '../../ui/Markdown';
import { Page } from '../../ui/Page';
import styles from './BrowseScreen.module.css';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Browse every card of a deck, filter by section, search (accent-insensitive). */
export default function BrowseScreen() {
  const { deckId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const [deck, setDeck] = useState<DeckFile | null>(null);
  const [query, setQuery] = useState('');
  const section = params.get('section') ?? '';
  useEffect(() => {
    void loadDeck(deckId).then(setDeck);
  }, [deckId]);

  const items = useMemo(() => {
    if (!deck) return [];
    const q = norm(query.trim());
    return deckItems(deck)
      .filter((i) => !section || i.section === section)
      .map((i) => ({ item: i, ...itemText(i) }))
      .filter((x) => !q || norm(`${x.question} ${x.answer}`).includes(q));
  }, [deck, query, section]);

  return (
    <Page title={t.browse.title}>
      <Link to={`/decks/${deckId}`} className={styles.back}>
        ← {deck?.title}
      </Link>
      <div className={styles.filters}>
        <label className={styles.search}>
          <span className="visually-hidden">{t.browse.search}</span>
          <input
            type="search"
            placeholder={t.browse.search}
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
        <label>
          <span className="visually-hidden">{t.browse.section}</span>
          <select
            value={section}
            onChange={(e) => {
              const v = e.currentTarget.value;
              setParams(v ? { section: v } : {});
            }}
          >
            <option value="">{t.browse.allSections}</option>
            {deck?.sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className={styles.count} aria-live="polite">
        {items.length} {t.decks.cards}
      </p>
      <ul className={styles.list}>
        {items.map(({ item, question, answer }) => (
          <li key={item.itemId} className={styles.item}>
            <span className={styles.type}>{t.browse.types[item.card.type]}</span>
            <Markdown className={styles.q} text={question} />
            <Markdown className={styles.a} text={answer} />
          </li>
        ))}
      </ul>
    </Page>
  );
}
