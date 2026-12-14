import { useDeferredValue, useMemo, useRef } from 'react';
import type { ModuleEntry } from '../../content/types';
import { fmt, plural, t } from '../../i18n';
import { prefersReducedMotion } from '../../lib/motionPrefs';
import { queryTokens } from '../../lib/search';
import { ProgressRing } from '../../ui/ProgressRing';
import { SearchField } from '../../ui/SearchField';
import type { DeckCounts } from '../home/useDueCounts';
import { useAchievements } from '../boss/useBossIdentity';
import { CourseRow, type Kind } from './CatalogParts';
import { buildIndex, searchCatalog, type CourseHit } from './catalogSearch';
import { groupByPart, partOf } from './parts';
import { useRememberedState } from './rememberedState';
import { summarize, useCatalogData } from './useCatalogData';
import styles from './catalog.module.css';

const C = t.catalog;
const FILTERS = ['all', 'due', 'started', 'fresh'] as const;
type Filter = (typeof FILTERS)[number];

function passes(filter: Filter, c: DeckCounts | undefined): boolean {
  if (filter === 'all') return true;
  if (!c) return false;
  if (filter === 'due') return c.learning + c.review > 0;
  if (filter === 'started') return c.seen > 0;
  return c.seen === 0;
}

/** One module's courses, with a search and quick filters. */
export function ModuleCourses({
  kind,
  mod,
  cram = false,
}: {
  kind: Kind;
  mod: ModuleEntry;
  cram?: boolean;
}) {
  const mods = useMemo(() => [mod], [mod]);
  const { decks, counts } = useCatalogData(mods);
  const achievements = useAchievements();
  const [query, setQuery] = useRememberedState(`${kind}:${mod.id}:q`, '');
  const [filter, setFilter] = useRememberedState<Filter>(`${kind}:${mod.id}:f`, 'all');
  const deferred = useDeferredValue(query);
  const tokens = useMemo(() => queryTokens(deferred), [deferred]);
  const index = useMemo(() => buildIndex(mods, decks), [mods, decks]);

  const hits = useMemo<CourseHit[]>(
    () =>
      tokens.length
        ? searchCatalog(index, tokens).courses
        : mod.decks.map((deck) => ({ mod, deck })),
    [index, tokens, mod],
  );
  const tally = useMemo(() => {
    const out = {} as Record<Filter, number>;
    for (const f of FILTERS) out[f] = hits.filter((h) => passes(f, counts?.get(h.deck.id))).length;
    return out;
  }, [hits, counts]);
  const shown = useMemo(
    () => hits.filter((h) => passes(filter, counts?.get(h.deck.id))),
    [hits, filter, counts],
  );

  // the module's parts (« Sémiologie », « Radiologie »…), each under its own heading;
  // search results stay in relevance order, each row naming its part instead
  const groups = useMemo(
    () => (tokens.length ? [{ part: null, items: shown }] : groupByPart(mod, shown)),
    [tokens, shown, mod],
  );
  const toolbar = useRef<HTMLDivElement>(null);
  const partId = (id: string) => `${kind}-${mod.id}-part-${id}`;

  /** Scrolls to a part's heading, just below the floating search bar. */
  function jumpTo(id: string) {
    const head = document.getElementById(partId(id));
    if (!head) return;
    const bar = toolbar.current;
    const covered = bar ? (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight : 0;
    const top = head.getBoundingClientRect().top + window.scrollY - covered - 12;
    window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    head.focus({ preventScroll: true });
  }

  const summary = summarize(mod, counts);
  const ratio = summary ? summary.seen / Math.max(1, summary.total) : 0;
  const narrowed = tokens.length > 0 || filter !== 'all';

  const row = (hit: CourseHit) => (
    <li key={hit.deck.id}>
      <CourseRow
        kind={kind}
        deck={hit.deck}
        counts={counts?.get(hit.deck.id)}
        cram={cram}
        tokens={tokens}
        caption={tokens.length ? partOf(mod, hit.deck)?.title : undefined}
        section={hit.section}
        achievements={achievements}
      />
    </li>
  );
  const parted = groups.filter((g) => g.part).length;

  return (
    <>
      <div className={styles.summary}>
        <ProgressRing ratio={ratio} size={48} label={`${Math.round(ratio * 100)} %`} />
        <p className={styles.summaryText}>
          <strong>
            {plural(mod.decks.length, C.courses)}
            {summary && ` · ${plural(summary.total, C.cards)}`}
          </strong>
          <span>{!summary ? '…' : summary.due > 0 ? plural(summary.due, C.due) : C.upToDate}</span>
        </p>
      </div>

      {parted > 1 && (
        <nav className={styles.partNav} aria-label={C.partsNav}>
          {groups.map(
            ({ part }) =>
              part && (
                <button
                  key={part.id}
                  type="button"
                  className={styles.partJump}
                  onClick={() => jumpTo(part.id)}
                >
                  {part.title}
                </button>
              ),
          )}
        </nav>
      )}

      <div className={styles.toolbar} ref={toolbar}>
        <SearchField value={query} onChange={setQuery} placeholder={C.searchCourses} />
        <div className={styles.chips} role="group" aria-label={C.filterLabel}>
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              className={styles.chip}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {C.filters[f]}
              {counts && <span className={styles.chipCount}>{tally[f]}</span>}
            </button>
          ))}
        </div>
      </div>

      <p className={narrowed ? styles.count : 'visually-hidden'} role="status">
        {narrowed && shown.length > 0 && plural(shown.length, C.results)}
      </p>

      {shown.length > 0 ? (
        <div className={styles.parts}>
          {groups.map(({ part, items }) =>
            part ? (
              <section key={part.id} className={styles.part} aria-labelledby={partId(part.id)}>
                <h2 id={partId(part.id)} className={styles.partHead} tabIndex={-1}>
                  <span>{part.title}</span>{' '}
                  <span className={styles.partCount}>{plural(items.length, C.courses)}</span>
                </h2>
                <ul className={styles.courses}>{items.map(row)}</ul>
              </section>
            ) : (
              <ul key="" className={styles.courses}>
                {items.map(row)}
              </ul>
            ),
          )}
        </div>
      ) : !counts && filter !== 'all' ? null : (
        <div className={styles.empty}>
          {tokens.length > 0 ? (
            <>
              <strong>{fmt(C.noResults, { q: deferred.trim() })}</strong>
              <span>{C.noResultsHint}</span>
            </>
          ) : (
            <strong>{C.emptyFilter}</strong>
          )}
        </div>
      )}
    </>
  );
}
