import type { DeckEntry, DeckFile, ModuleEntry } from '../../content/types';
import { fold } from '../../lib/search';
import { partOf } from './parts';
import { isOpen } from './useCatalogData';

interface CourseDoc {
  mod: ModuleEntry;
  deck: DeckEntry;
  title: string;
  /** the course's part (« Radiologie »), folded; empty when the module has no parts */
  part: string;
  modTitle: string;
  sections: { title: string; folded: string }[];
}

export interface CatalogIndex {
  modules: { mod: ModuleEntry; folded: string }[];
  courses: CourseDoc[];
}

export interface CourseHit {
  mod: ModuleEntry;
  deck: DeckEntry;
  /** a section title that matched, when the course title alone did not */
  section?: string;
}

/** Folded titles (and section titles once the decks are loaded), computed once. */
export function buildIndex(
  modules: readonly ModuleEntry[],
  decks: Map<string, DeckFile> | null,
): CatalogIndex {
  return {
    modules: modules.map((mod) => ({ mod, folded: fold(mod.title) })),
    courses: modules.filter(isOpen).flatMap((mod) =>
      mod.decks.map((deck) => ({
        mod,
        deck,
        title: fold(deck.title),
        part: fold(partOf(mod, deck)?.title ?? ''),
        modTitle: fold(mod.title),
        sections: (decks?.get(deck.id)?.sections ?? []).map((s) => ({
          title: s.title,
          folded: fold(s.title),
        })),
      })),
    ),
  };
}

/**
 * Every word must appear in the course (title, part or a section) or its module's
 * name, and at least one in the course itself: « neuro glasgow » finds
 * « Cours 13 · Troubles de la conscience » through its section « Score de
 * Glasgow ». Title matches come before section matches; catalog order otherwise.
 */
export function searchCatalog(index: CatalogIndex, tokens: readonly string[]) {
  const modules = index.modules
    .filter((m) => tokens.every((t) => m.folded.includes(t)))
    .map((m) => m.mod);
  const scored: { hit: CourseHit; score: number }[] = [];
  for (const c of index.courses) {
    let inCourse = false;
    let section: string | undefined;
    let ok = true;
    for (const t of tokens) {
      if (c.title.includes(t) || c.part.includes(t)) {
        inCourse = true;
        continue;
      }
      const s = c.sections.find((x) => x.folded.includes(t));
      if (s) {
        inCourse = true;
        section ??= s.title;
      } else if (!c.modTitle.includes(t)) {
        ok = false;
        break;
      }
    }
    if (ok && inCourse)
      scored.push({ hit: { mod: c.mod, deck: c.deck, section }, score: section ? 1 : 0 });
  }
  // stable sort: keeps the catalog order inside each group
  const courses = scored.sort((a, b) => a.score - b.score).map((s) => s.hit);
  return { modules, courses };
}
