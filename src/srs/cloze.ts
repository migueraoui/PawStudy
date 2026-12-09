/** Anki-style cloze: {{c1::answer}} or {{c1::answer::hint}}. */
const CLOZE_RE = /\{\{c(\d+)::(.*?)(?:::(.*?))?\}\}/g;

/** Sorted, unique cloze numbers in a text: "{{c1::a}} {{c2::b}} {{c1::c}}" → [1, 2]. */
export function clozeIndexes(text: string): number[] {
  const found = new Set<number>();
  for (const match of text.matchAll(CLOZE_RE)) found.add(Number(match[1]));
  return [...found].sort((a, b) => a - b);
}

export type ClozePart =
  | { kind: 'text'; value: string }
  | { kind: 'blank'; hint?: string }
  | { kind: 'answer'; value: string };

/**
 * Split a cloze text for display. On the front the active deletion becomes a
 * blank; on the back it is shown highlighted. Other deletions show plainly.
 */
export function renderCloze(text: string, active: number, revealed: boolean): ClozePart[] {
  const parts: ClozePart[] = [];
  let last = 0;
  for (const match of text.matchAll(CLOZE_RE)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ kind: 'text', value: text.slice(last, index) });
    const n = Number(match[1]);
    const answer = match[2] ?? '';
    if (n !== active) parts.push({ kind: 'text', value: answer });
    else if (revealed) parts.push({ kind: 'answer', value: answer });
    else parts.push({ kind: 'blank', hint: match[3] });
    last = index + match[0].length;
  }
  if (last < text.length) parts.push({ kind: 'text', value: text.slice(last) });
  return mergeText(parts);
}

function mergeText(parts: ClozePart[]): ClozePart[] {
  const out: ClozePart[] = [];
  for (const p of parts) {
    const prev = out[out.length - 1];
    if (p.kind === 'text' && prev?.kind === 'text') prev.value += p.value;
    else out.push({ ...p });
  }
  return out;
}

/** Plain text of a cloze with every deletion filled in (for search/browse). */
export function clozePlain(text: string): string {
  return text.replace(CLOZE_RE, (_m, _n, answer: string) => answer);
}
