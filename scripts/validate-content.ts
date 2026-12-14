/**
 * Checks every deck listed in content/decks/index.json.
 * Run: node scripts/validate-content.ts   (Node 22.18+ strips the types)
 * Prints the cards flagged needsReview, and exits 1 on any error.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const decksDir = join(root, 'content/decks');
const errors: string[] = [];
const review: string[] = [];
const ID = /^[a-z0-9]+(\.[a-z0-9-]+)+$/;
const CLOZE = /\{\{c(\d+)::(.*?)(?:::(.*?))?\}\}/g;

type Json = Record<string, unknown>;
const str = (v: unknown) => typeof v === 'string' && v.trim().length > 0;

function checkCard(c: Json, where: string, sections: Set<string>, seen: Set<string>): number {
  const err = (m: string) => errors.push(`${where}: ${m}`);
  if (!str(c.id) || !ID.test(c.id as string)) err(`bad id ${JSON.stringify(c.id)}`);
  else if (seen.has(c.id as string)) err(`duplicate id ${c.id}`);
  else seen.add(c.id as string);
  if (!sections.has(c.section as string)) err(`unknown section ${JSON.stringify(c.section)}`);
  if (!Array.isArray(c.tags)) err('tags must be an array');
  const src = c.source as Json | undefined;
  if (!src || !Number.isInteger(src.page) || (src.page as number) < 1) err('source.page missing');
  if (c.needsReview) review.push(`${c.id} (p. ${src?.page ?? '?'})`);
  switch (c.type) {
    case 'basic':
      if (!str(c.front) || !str(c.back)) err('basic card needs front and back');
      return 1;
    case 'cloze': {
      const nums = [...String(c.text ?? '').matchAll(CLOZE)].map((m) => {
        if (!str(m[2])) err(`empty cloze c${m[1]}`);
        return Number(m[1]);
      });
      const uniq = [...new Set(nums)].sort((a, b) => a - b);
      if (uniq.length === 0) err('cloze card without {{cN::…}}');
      if (uniq.some((n, i) => n !== i + 1))
        err(`cloze numbers must be c1…cN, got ${uniq.join(',')}`);
      if (/\{\{(?!c\d+::)/.test(String(c.text))) err('malformed {{…}}');
      return uniq.length;
    }
    case 'qcm': {
      const opts = c.options as unknown[];
      const ans = c.answers as unknown[];
      if (!str(c.question)) err('qcm needs a question');
      if (!Array.isArray(opts) || opts.length < 2 || opts.length > 6 || !opts.every(str))
        err('qcm needs 2–6 options');
      if (!Array.isArray(ans) || ans.length === 0) err('qcm needs answers');
      else if (
        ans.some(
          (a) => !Number.isInteger(a) || (a as number) < 0 || (a as number) >= (opts?.length ?? 0),
        )
      )
        err('qcm answer index out of range');
      else if (new Set(ans).size !== ans.length) err('qcm duplicate answers');
      if (!str(c.explanation)) err('qcm needs an explanation');
      return 1;
    }
    default:
      err(`unknown type ${JSON.stringify(c.type)}`);
      return 0;
  }
}

const index = JSON.parse(readFileSync(join(decksDir, 'index.json'), 'utf8')) as {
  modules: {
    id: string;
    comingSoon?: boolean;
    parts?: { id: string; title: string }[];
    decks: { id: string; file: string; part?: string }[];
  }[];
};
const seen = new Set<string>();
let total = 0;
for (const mod of index.modules) {
  // a module split into parts: every course names one of its parts, every part has a course
  const parts = new Set((mod.parts ?? []).map((p) => p.id));
  if (mod.parts && parts.size !== mod.parts.length) errors.push(`${mod.id}: duplicate part id`);
  for (const p of mod.parts ?? [])
    if (!/^[a-z0-9-]+$/.test(p.id) || !p.title?.trim()) errors.push(`${mod.id}: bad part ${p.id}`);
  for (const entry of mod.decks) {
    if (mod.parts ? !entry.part || !parts.has(entry.part) : entry.part)
      errors.push(`${entry.id}: part ${JSON.stringify(entry.part)} is not a part of ${mod.id}`);
  }
  for (const id of parts)
    if (!mod.decks.some((d) => d.part === id)) errors.push(`${mod.id}: part ${id} has no course`);

  for (const entry of mod.decks) {
    const file = join(decksDir, entry.file);
    if (!existsSync(file)) {
      if (!mod.comingSoon) errors.push(`${entry.file}: file missing`);
      continue;
    }
    const deck = JSON.parse(readFileSync(file, 'utf8')) as Json;
    if (deck.schemaVersion !== 1) errors.push(`${entry.file}: schemaVersion must be 1`);
    if (deck.id !== entry.id) errors.push(`${entry.file}: id ${deck.id} ≠ index ${entry.id}`);
    const sections = new Set(((deck.sections as Json[]) ?? []).map((s) => s.id as string));
    const cards = (deck.cards as Json[]) ?? [];
    let items = 0;
    cards.forEach(
      (c, i) => (items += checkCard(c, `${entry.file} #${i} ${c.id ?? ''}`, sections, seen)),
    );
    total += items;
    console.log(`✓ ${entry.id}: ${cards.length} cards, ${items} review items`);
  }
}
if (review.length) console.log(`\nneedsReview (${review.length}):\n  ${review.join('\n  ')}`);
if (errors.length) {
  console.error(`\n✗ ${errors.length} error(s):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`\nAll decks valid — ${total} review items.`);
