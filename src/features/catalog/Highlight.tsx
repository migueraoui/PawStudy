import { useMemo } from 'react';
import { highlightParts } from '../../lib/search';

/** Text with the searched words marked. */
export function Highlight({ text, tokens }: { text: string; tokens: readonly string[] }) {
  const parts = useMemo(() => highlightParts(text, tokens), [text, tokens]);
  return <>{parts.map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text))}</>;
}
