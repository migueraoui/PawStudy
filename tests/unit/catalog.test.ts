import { describe, expect, it } from 'vitest';
import indexJson from '../../content/decks/index.json';
import conscience from '../../content/decks/neurologique/troubles-conscience.json';
import { splitCourseTitle } from '../../src/content/courseTitle';
import type { DeckFile, DeckIndex } from '../../src/content/types';
import { buildIndex, searchCatalog } from '../../src/features/catalog/catalogSearch';
import { courseCaption, groupByPart } from '../../src/features/catalog/parts';
import { shuffledOrder } from '../../src/features/review/qcm';
import { fold, highlightParts, queryTokens } from '../../src/lib/search';

const catalog = indexJson as DeckIndex;
const titles = (r: ReturnType<typeof searchCatalog>) => r.courses.map((c) => c.deck.id);

describe('search helpers', () => {
  it('ignores accents, case and apostrophe style', () => {
    expect(fold('Céphalées ET Migraines')).toBe('cephalees et migraines');
    expect(fold('L’examen')).toBe("l'examen");
    expect(queryTokens('  Céphalée  cephalee ')).toEqual(['cephalee']);
  });

  it('marks the matched letters of the original text', () => {
    const parts = highlightParts('Syndrome cérébelleux', ['cereb']);
    expect(parts).toEqual([
      { text: 'Syndrome ', hit: false },
      { text: 'céréb', hit: true },
      { text: 'elleux', hit: false },
    ]);
  });
});

describe('catalog search', () => {
  const decks = new Map<string, DeckFile>([['neuro.conscience', conscience as DeckFile]]);
  const index = buildIndex(catalog.modules, decks);

  it('finds a course by its title, without accents', () => {
    expect(titles(searchCatalog(index, queryTokens('cerebelleux')))).toEqual(['neuro.cerebelleux']);
  });

  it('finds a course by its number', () => {
    expect(titles(searchCatalog(index, queryTokens('cours 13')))).toEqual(['neuro.conscience']);
  });

  it('finds a course through one of its sections and says which', () => {
    const r = searchCatalog(index, queryTokens('glasgow'));
    expect(r.courses).toHaveLength(1);
    expect(r.courses[0]?.deck.id).toBe('neuro.conscience');
    expect(r.courses[0]?.section).toMatch(/Glasgow/);
  });

  it('lets a word match the module name, but not only the module name', () => {
    expect(titles(searchCatalog(index, queryTokens('neuro vestibulaire')))).toEqual([
      'neuro.vestibulaire',
    ]);
    const r = searchCatalog(index, queryTokens('neurologique'));
    expect(r.modules.map((m) => m.id)).toEqual(['neuro']);
    // « Examens complémentaires en neurologie » has the word in its own title
    expect(titles(r)).not.toContain('neuro.vestibulaire');
  });

  it('lists title matches before section matches', () => {
    const r = searchCatalog(index, queryTokens('conscience'));
    expect(r.courses[0]?.section).toBeUndefined();
  });
});

describe('module parts', () => {
  const neuro = catalog.modules.find((m) => m.id === 'neuro')!;
  const hits = neuro.decks.map((deck) => ({ deck }));

  it('splits Neurologique into Sémiologie, Radiologie and Physiopathologie', () => {
    const groups = groupByPart(neuro, hits);
    expect(groups.map((g) => [g.part?.title, g.items.length])).toEqual([
      ['Sémiologie', 14],
      ['Radiologie', 2],
      ['Physiopathologie', 1],
    ]);
    // the fourteen published courses keep their ids, order and numbers
    expect(groups[0]?.items.map((h) => splitCourseTitle(h.deck.title).num)).toEqual(
      Array.from({ length: 14 }, (_, i) => String(i + 1)),
    );
    expect(groups[0]?.items[0]?.deck.id).toBe('neuro.examen');
    expect(groups[1]?.items.map((h) => h.deck.title)).toEqual([
      'Cours 1 · Imagerie ostéo-articulaire',
      'Cours 2 · Imagerie du système nerveux',
    ]);
    expect(groups[2]?.items[0]?.deck.id).toBe('neuro.douleur');
  });

  it('leaves a module without parts (or a course naming none) as one plain list', () => {
    const plain = { ...neuro, parts: undefined };
    expect(groupByPart(plain, hits)).toEqual([{ part: null, items: hits }]);
    const stray = [...hits, { deck: { id: 'neuro.x', title: 'X', part: 'nope' } }];
    const groups = groupByPart(neuro, stray);
    expect(groups[0]).toEqual({ part: null, items: [stray.at(-1)] });
    expect(groups).toHaveLength(4);
  });

  it('names the part in search results and finds a course by its part', () => {
    const douleur = neuro.decks.find((d) => d.id === 'neuro.douleur')!;
    expect(courseCaption(neuro, douleur)).toBe('Neurologique · Physiopathologie');
    const index = buildIndex(catalog.modules, null);
    expect(titles(searchCatalog(index, queryTokens('radiologie')))).toEqual([
      'neuro.imagerie-osteo',
      'neuro.imagerie-snc',
    ]);
    expect(titles(searchCatalog(index, queryTokens('physiopatho')))).toEqual(['neuro.douleur']);
  });
});

describe('course titles', () => {
  it('splits the course number from its name', () => {
    expect(splitCourseTitle('Cours 7 · Troubles de la sensibilité')).toEqual({
      num: '7',
      name: 'Troubles de la sensibilité',
    });
    expect(splitCourseTitle('Insuffisance cardiaque')).toEqual({
      num: null,
      name: 'Insuffisance cardiaque',
    });
  });
});

describe('QCM option order', () => {
  it('is a permutation of every option', () => {
    for (let n = 2; n <= 6; n++) {
      expect([...shuffledOrder(n)].sort()).toEqual([...Array(n).keys()]);
    }
  });

  it('does not keep the file order every time', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 50; i++) seen.add(shuffledOrder(5).join());
    expect(seen.size).toBeGreaterThan(10);
  });
});
