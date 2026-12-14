import type { DeckEntry, ModuleEntry, ModulePart } from '../../content/types';

export interface PartGroup<T> {
  /** null: courses outside any part (a module without parts, or a course naming none) */
  part: ModulePart | null;
  items: T[];
}

/** The part a course belongs to, when its module is split into parts. */
export function partOf(mod: ModuleEntry, deck: DeckEntry): ModulePart | null {
  if (!deck.part) return null;
  return mod.parts?.find((p) => p.id === deck.part) ?? null;
}

/** « Neurologique · Radiologie »: where a course sits, for search results. */
export function courseCaption(mod: ModuleEntry, deck: DeckEntry): string {
  const part = partOf(mod, deck);
  return part ? `${mod.title} · ${part.title}` : mod.title;
}

/**
 * Courses grouped by part, in the module's part order, keeping the course order within a part.
 * Courses outside any part come first, without a heading. Empty parts are left out.
 */
export function groupByPart<T extends { deck: DeckEntry }>(
  mod: ModuleEntry,
  items: readonly T[],
): PartGroup<T>[] {
  const loose: T[] = [];
  const byPart = new Map<string, T[]>((mod.parts ?? []).map((p) => [p.id, []]));
  for (const item of items) {
    const list = item.deck.part ? byPart.get(item.deck.part) : undefined;
    (list ?? loose).push(item);
  }
  const groups: PartGroup<T>[] = loose.length ? [{ part: null, items: loose }] : [];
  for (const part of mod.parts ?? []) {
    const list = byPart.get(part.id);
    if (list?.length) groups.push({ part, items: list });
  }
  return groups;
}
