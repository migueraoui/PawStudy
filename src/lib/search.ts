/**
 * Accent- and case-insensitive search helpers (« cephalee » finds « Céphalées »).
 * Everything works on folded strings so a keystroke costs a few `includes` calls.
 */
const MARKS = /[̀-ͯ]/g;

/** Lower case, no accents, straight apostrophes. */
export function fold(s: string): string {
  return s.normalize('NFD').replace(MARKS, '').toLowerCase().replace(/[’`]/g, "'");
}

/** The words of a query, folded, without duplicates. */
export function queryTokens(query: string): string[] {
  return [...new Set(fold(query).split(/\s+/).filter(Boolean))];
}

/** Text cut into plain and matched parts, to show the matches with <mark>. */
export function highlightParts(text: string, tokens: readonly string[]) {
  if (tokens.length === 0) return [{ text, hit: false }];
  const chars = Array.from(text);
  // fold character by character so a match in the folded text maps back to the original
  let folded = '';
  const origin: number[] = [];
  chars.forEach((c, i) => {
    for (const f of fold(c)) {
      folded += f;
      origin.push(i);
    }
  });
  const hit = chars.map(() => false);
  for (const token of tokens) {
    for (let at = folded.indexOf(token); at !== -1; at = folded.indexOf(token, at + token.length)) {
      for (const i of origin.slice(at, at + token.length)) hit[i] = true;
    }
  }
  const parts: { text: string; hit: boolean }[] = [];
  chars.forEach((c, i) => {
    const h = hit[i] ?? false;
    const last = parts[parts.length - 1];
    if (last && last.hit === h) last.text += c;
    else parts.push({ text: c, hit: h });
  });
  return parts;
}
