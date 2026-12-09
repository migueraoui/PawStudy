import type { ReactNode } from 'react';

/** **bold** and *italic* inside one line → React nodes (no HTML parsing). */
export function markdownInline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*|\*([^*]+)\*)/g;
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(re)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(text.slice(last, idx));
    if (m[2] !== undefined) out.push(<strong key={`${keyPrefix}b${i++}`}>{m[2]}</strong>);
    else out.push(<em key={`${keyPrefix}i${i++}`}>{m[3]}</em>);
    last = idx + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
