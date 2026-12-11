/*
 * Course content lives in Firestore so new courses and questions reach the app
 * without a new release:
 *
 *   content/catalog               { schemaVersion: 1, modules: ModuleEntry[] }  (each deck has its hash)
 *   content/catalog/decks/{id}    { hash, json }   json = the deck file, as uploaded
 *
 * scripts/upload-content.mjs writes them from content/decks/ when main is deployed.
 * The app keeps a copy in IndexedDB (table `content`) and reads that first, then
 * the copy bundled in the app (first launch, or Firestore unreachable).
 */
import { db as defaultDb, type PawDb } from '../db/db';
import type { ContentRow } from '../db/types';
import type { DeckFile, ModuleEntry } from './types';

export const CATALOG_ID = 'catalog';

export interface RemoteCatalog {
  schemaVersion: 1;
  modules: ModuleEntry[];
}
export interface RemoteDeck {
  hash: string;
  json: string;
}
/** Read-only view of the Firestore content (real or test stand-in). */
export interface ContentSource {
  catalog(): Promise<RemoteCatalog | null>;
  deck(id: string): Promise<RemoteDeck | null>;
}

function isDeck(json: string, id: string): boolean {
  try {
    const d = JSON.parse(json) as Partial<DeckFile>;
    return d.id === id && Array.isArray(d.cards) && Array.isArray(d.sections);
  } catch {
    return false;
  }
}

/**
 * Bring this phone's content up to date: one read for the catalog, plus one per
 * deck whose hash changed. Returns the ids of the decks downloaded. A deck that
 * fails its checks is skipped (the previous or bundled copy stays in use).
 */
export async function refreshContent(
  source: ContentSource,
  db: PawDb = defaultDb,
): Promise<string[]> {
  const catalog = await source.catalog();
  if (!catalog || catalog.schemaVersion !== 1 || !Array.isArray(catalog.modules)) return [];

  const wanted = catalog.modules.flatMap((m) => m.decks);
  const have = new Map((await db.content.toArray()).map((r) => [r.id, r]));
  const now = Date.now();
  const fresh: ContentRow[] = [];
  for (const d of wanted) {
    if (!d.hash || have.get(d.id)?.hash === d.hash) continue;
    const remote = await source.deck(d.id);
    if (!remote || remote.hash !== d.hash || !isDeck(remote.json, d.id)) continue;
    fresh.push({ id: d.id, hash: d.hash, json: remote.json, savedAt: now });
  }

  const catalogJson = JSON.stringify({ modules: catalog.modules });
  const ids = new Set(wanted.map((d) => d.id));
  const gone = [...have.keys()].filter((id) => id !== CATALOG_ID && !ids.has(id));
  if (!fresh.length && !gone.length && have.get(CATALOG_ID)?.json === catalogJson) return [];

  await db.transaction('rw', db.content, async () => {
    await db.content.bulkPut(fresh);
    await db.content.bulkDelete(gone);
    await db.content.put({ id: CATALOG_ID, hash: '', json: catalogJson, savedAt: now });
  });
  return fresh.map((r) => r.id);
}
