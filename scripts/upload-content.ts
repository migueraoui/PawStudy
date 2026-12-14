/**
 * Uploads the courses and questions in content/decks/ to Firestore, where the app
 * reads them (see src/content/remote.ts). Only decks whose content changed are written.
 *
 *   node scripts/upload-content.ts --dry-run   show what would change (no key needed)
 *   FIREBASE_SERVICE_ACCOUNT='<key JSON>' node scripts/upload-content.ts
 *
 * CI runs it on every merge to main, after `npm run validate:content`, with the
 * FIREBASE_SERVICE_ACCOUNT repository secret. The key is never printed.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const decksDir = join(root, 'content/decks');
const dryRun = process.argv.includes('--dry-run');
/** Firestore documents hold at most 1 MiB; keep room for the other fields. */
const MAX_BYTES = 900_000;

interface IndexDeck {
  id: string;
  title: string;
  file?: string;
  part?: string;
}
interface IndexModule {
  id: string;
  title: string;
  icon: string;
  order: number;
  comingSoon?: boolean;
  decks: IndexDeck[];
}

const index = JSON.parse(readFileSync(join(decksDir, 'index.json'), 'utf8')) as {
  modules: IndexModule[];
};

const decks = new Map<string, { hash: string; json: string; cards: number }>();
const modules = index.modules.map((m) => ({
  ...m,
  decks: m.decks.map((d) => {
    if (!d.file) throw new Error(`${d.id}: "file" missing in index.json`);
    const parsed = JSON.parse(readFileSync(join(decksDir, d.file), 'utf8')) as {
      id: string;
      cards: unknown[];
    };
    if (parsed.id !== d.id) throw new Error(`${d.file}: id ${parsed.id} ≠ ${d.id} in index.json`);
    const json = JSON.stringify(parsed);
    const bytes = Buffer.byteLength(json);
    if (bytes > MAX_BYTES)
      throw new Error(`${d.id} is ${bytes} bytes: split it into smaller decks (max ${MAX_BYTES})`);
    const hash = createHash('sha256').update(json).digest('hex');
    decks.set(d.id, { hash, json, cards: parsed.cards.length });
    // Firestore refuses undefined fields: only courses of a module split into parts carry one
    return {
      id: d.id,
      title: d.title,
      hash,
      cards: parsed.cards.length,
      ...(d.part ? { part: d.part } : {}),
    };
  }),
}));
const catalog = { schemaVersion: 1 as const, modules };

if (dryRun) {
  for (const [id, d] of decks) console.log(`${id}: ${d.cards} cards, ${d.hash.slice(0, 12)}…`);
  console.log(`dry run: ${decks.size} deck(s), nothing uploaded`);
  process.exit(0);
}

const key = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!key) {
  console.error('FIREBASE_SERVICE_ACCOUNT is not set (use --dry-run to check without uploading)');
  process.exit(1);
}

const { cert, initializeApp } = await import('firebase-admin/app');
const { FieldValue, getFirestore } = await import('firebase-admin/firestore');
const credentials = JSON.parse(key) as { project_id: string };
initializeApp({ credential: cert(credentials as never), projectId: credentials.project_id });
const fs = getFirestore();

const catalogRef = fs.doc('content/catalog');
const current = (await catalogRef.get()).data() as
  { modules?: { decks: { id: string; hash?: string }[] }[] } | undefined;
const remoteHash = new Map(
  (current?.modules ?? []).flatMap((m) => m.decks).map((d) => [d.id, d.hash]),
);

const batch = fs.batch();
let changed = 0;
for (const [id, d] of decks) {
  if (remoteHash.get(id) === d.hash) continue;
  batch.set(catalogRef.collection('decks').doc(id), {
    hash: d.hash,
    json: d.json,
    updatedAt: FieldValue.serverTimestamp(),
  });
  console.log(`↑ ${id} (${d.cards} cards)`);
  changed++;
}
for (const id of remoteHash.keys()) {
  if (decks.has(id)) continue;
  batch.delete(catalogRef.collection('decks').doc(id));
  console.log(`✕ ${id}`);
  changed++;
}
const sameCatalog = JSON.stringify(current?.modules) === JSON.stringify(catalog.modules);
if (!sameCatalog) batch.set(catalogRef, { ...catalog, updatedAt: FieldValue.serverTimestamp() });
// decks are written in the same batch as the catalog that points to them
if (changed || !sameCatalog) await batch.commit();
console.log(
  changed || !sameCatalog ? `content uploaded (${changed} deck change(s))` : 'content up to date',
);
