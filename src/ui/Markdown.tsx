import { Fragment, type ReactNode } from 'react';
import { markdownInline as inline } from './markdownInline';

/**
 * Tiny, safe Markdown subset for card text: **bold**, *italic*, "- " lists and
 * line breaks. Builds React nodes (never innerHTML), so deck content can't inject HTML.
 */
export function Markdown({ text, className }: { text: string; className?: string }) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = (k: number) => {
    if (list.length) {
      blocks.push(
        <ul key={`ul${k}`}>
          {list.map((l, j) => (
            <li key={j}>{inline(l, `l${k}-${j}`)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  lines.forEach((line, k) => {
    const item = /^\s*[-•]\s+(.*)$/.exec(line);
    if (item) {
      list.push(item[1] ?? '');
      return;
    }
    flush(k);
    if (line.trim() === '') return;
    blocks.push(<p key={`p${k}`}>{inline(line, `p${k}`)}</p>);
  });
  flush(lines.length);
  return (
    <div className={className}>
      {blocks.map((b, i) => (
        <Fragment key={i}>{b}</Fragment>
      ))}
    </div>
  );
}
