import { useDeferredValue, useMemo } from 'react';
import { useCatalog } from '../../content/useContent';
import { fmt, plural, t } from '../../i18n';
import { queryTokens } from '../../lib/search';
import { SearchField } from '../../ui/SearchField';
import { useAchievements } from '../boss/useBossIdentity';
import { CourseRow, ModuleCard, type Kind } from './CatalogParts';
import { buildIndex, searchCatalog } from './catalogSearch';
import { courseCaption } from './parts';
import { useRememberedState } from './rememberedState';
import { sortModules, summarize, useCatalogData } from './useCatalogData';
import styles from './catalog.module.css';

const C = t.catalog;

/**
 * Top level of the Decks and Réviser tabs: one card per module, and a search
 * across modules, courses and their sections.
 */
export function ModuleList({ kind, cram = false }: { kind: Kind; cram?: boolean }) {
  const catalog = useCatalog();
  const modules = useMemo(() => sortModules(catalog.modules), [catalog]);
  const { decks, counts } = useCatalogData(modules);
  const achievements = useAchievements();
  const [query, setQuery] = useRememberedState(`${kind}:q`, '');
  // typing stays instant; the list catches up in a lower-priority render
  const deferred = useDeferredValue(query);
  const tokens = useMemo(() => queryTokens(deferred), [deferred]);
  const index = useMemo(() => buildIndex(modules, decks), [modules, decks]);
  const found = useMemo(
    () => (tokens.length ? searchCatalog(index, tokens) : null),
    [index, tokens],
  );
  const total = found ? found.modules.length + found.courses.length : 0;

  return (
    <>
      <div className={styles.toolbar}>
        <SearchField value={query} onChange={setQuery} placeholder={C.searchAll} />
      </div>

      {found && (
        <p className={styles.count} role="status">
          {total > 0 && plural(total, C.results)}
        </p>
      )}

      {!found && (
        <ul className={styles.modules}>
          {modules.map((mod) => (
            <li key={mod.id}>
              <ModuleCard kind={kind} mod={mod} summary={summarize(mod, counts)} cram={cram} />
            </li>
          ))}
        </ul>
      )}

      {found && total === 0 && (
        <div className={styles.empty}>
          <strong>{fmt(C.noResults, { q: deferred.trim() })}</strong>
          <span>{C.noResultsHint}</span>
        </div>
      )}

      {found && found.modules.length > 0 && (
        <section className={styles.group} aria-labelledby={`${kind}-found-modules`}>
          <h2 id={`${kind}-found-modules`} className={styles.groupHead}>
            {C.modules}
          </h2>
          <ul className={styles.modules}>
            {found.modules.map((mod) => (
              <li key={mod.id}>
                <ModuleCard
                  kind={kind}
                  mod={mod}
                  summary={summarize(mod, counts)}
                  cram={cram}
                  tokens={tokens}
                  level={3}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {found && found.courses.length > 0 && (
        <section className={styles.group} aria-labelledby={`${kind}-found-courses`}>
          <h2 id={`${kind}-found-courses`} className={styles.groupHead}>
            {C.coursesHeading}
          </h2>
          <ul className={styles.courses}>
            {found.courses.map((hit) => (
              <li key={hit.deck.id}>
                <CourseRow
                  kind={kind}
                  deck={hit.deck}
                  counts={counts?.get(hit.deck.id)}
                  cram={cram}
                  tokens={tokens}
                  caption={courseCaption(hit.mod, hit.deck)}
                  section={hit.section}
                  achievements={achievements}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
