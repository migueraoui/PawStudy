import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSettings } from '../../app/settingsContext';
import { loadDeck } from '../../content/loader';
import type { DeckFile, ModuleEntry } from '../../content/types';
import { db } from '../../db/db';
import type { ProgressRow } from '../../db/types';
import { computeDeckCounts, todaysStudyLogs, type DeckCounts } from '../home/useDueCounts';

/** The open modules, in catalog order (coming-soon ones last). */
export function sortModules(modules: readonly ModuleEntry[]): ModuleEntry[] {
  return [...modules].sort((a, b) => a.order - b.order);
}

export function isOpen(mod: ModuleEntry): boolean {
  return !mod.comingSoon && mod.decks.length > 0;
}

/** Several decks at once, reloaded when one of them is downloaded again. null while loading. */
function useDecks(ids: readonly string[]): Map<string, DeckFile> | null {
  const idsKey = ids.join('|');
  const version = useLiveQuery(
    async () =>
      (await db.content.bulkGet(idsKey ? idsKey.split('|') : []))
        .map((r) => r?.hash ?? 'b')
        .join('|'),
    [idsKey],
  );
  const key = version === undefined ? null : `${idsKey}@${version}`;
  const [state, setState] = useState<{ key: string; decks: Map<string, DeckFile> } | null>(null);
  useEffect(() => {
    if (key === null) return;
    let live = true;
    const list = idsKey ? idsKey.split('|') : [];
    void Promise.allSettled(list.map((id) => loadDeck(id))).then((res) => {
      if (!live) return;
      const decks = new Map<string, DeckFile>();
      list.forEach((id, i) => {
        const r = res[i];
        if (r?.status === 'fulfilled') decks.set(id, r.value);
      });
      setState({ key, decks });
    });
    return () => {
      live = false;
    };
  }, [key, idsKey]);
  // keep the previous decks on screen while a new version loads
  return state && state.key.startsWith(`${idsKey}@`) ? state.decks : null;
}

/**
 * Decks and today's counts for every course of the given modules, with one
 * database read for all of them (instead of one live query per row).
 */
export function useCatalogData(modules: readonly ModuleEntry[]) {
  const ids = useMemo(
    () => modules.filter(isOpen).flatMap((m) => m.decks.map((d) => d.id)),
    [modules],
  );
  const decks = useDecks(ids);
  const { settings } = useSettings();
  const counts = useLiveQuery(async () => {
    if (!decks) return null;
    const now = new Date();
    const [rows, today] = await Promise.all([
      db.progress
        .where('deckId')
        .anyOf([...decks.keys()])
        .toArray(),
      todaysStudyLogs(now),
    ]);
    const byDeck = new Map<string, ProgressRow[]>();
    for (const r of rows) {
      const list = byDeck.get(r.deckId);
      if (list) list.push(r);
      else byDeck.set(r.deckId, [r]);
    }
    const out = new Map<string, DeckCounts>();
    for (const [id, deck] of decks) {
      const logs = today.filter((r) => r.deckId === id);
      out.set(id, computeDeckCounts(deck, byDeck.get(id) ?? [], logs, settings, now));
    }
    return out;
  }, [decks, settings.newPerDay, settings.maxReviewsPerDay]);
  return { decks, counts: counts ?? null };
}

export interface ModuleSummary {
  courses: number;
  total: number;
  seen: number;
  due: number;
  dueSeen: number;
}

/** Totals of a module's courses (null until every count is known). */
export function summarize(mod: ModuleEntry, counts: Map<string, DeckCounts> | null) {
  if (!counts) return null;
  const s: ModuleSummary = { courses: mod.decks.length, total: 0, seen: 0, due: 0, dueSeen: 0 };
  for (const d of mod.decks) {
    const c = counts.get(d.id);
    if (!c) continue;
    s.total += c.total;
    s.seen += c.seen;
    s.due += c.new + c.learning + c.review;
    s.dueSeen += c.learning + c.review;
  }
  return s;
}
