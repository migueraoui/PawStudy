import { describe, expect, it } from 'vitest';
import { clozeIndexes, clozePlain, renderCloze } from '../../src/srs/cloze';

describe('cloze', () => {
  const text = 'Le signe de {{c1::Babinski}} oriente vers un syndrome {{c2::pyramidal::type}}.';

  it('lists deletion numbers once, sorted', () => {
    expect(clozeIndexes('{{c2::a}} {{c1::b}} {{c2::c}}')).toEqual([1, 2]);
  });

  it('hides only the active deletion on the front', () => {
    expect(renderCloze(text, 2, false)).toEqual([
      { kind: 'text', value: 'Le signe de Babinski oriente vers un syndrome ' },
      { kind: 'blank', hint: 'type' },
      { kind: 'text', value: '.' },
    ]);
  });

  it('highlights the answer on the back', () => {
    const parts = renderCloze(text, 1, true);
    expect(parts[1]).toEqual({ kind: 'answer', value: 'Babinski' });
  });

  it('gives plain text for search', () => {
    expect(clozePlain(text)).toBe('Le signe de Babinski oriente vers un syndrome pyramidal.');
  });
});
