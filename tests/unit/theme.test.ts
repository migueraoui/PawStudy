import { describe, expect, it } from 'vitest';
import { resolveTheme } from '../../src/theme/resolveTheme';
import { fmt } from '../../src/i18n';

describe('resolveTheme', () => {
  it('uses the chosen theme when not following the system', () => {
    expect(resolveTheme('douceur-pastel', false, false)).toBe('douceur-pastel');
    expect(resolveTheme('nuit-rubis', false, true)).toBe('nuit-rubis');
  });

  it('maps system light → Douceur Pastel and dark → Nuit Rubis', () => {
    expect(resolveTheme('nuit-rubis', true, true)).toBe('douceur-pastel');
    expect(resolveTheme('douceur-pastel', true, false)).toBe('nuit-rubis');
  });
});

describe('fmt', () => {
  it('replaces placeholders and keeps unknown ones', () => {
    expect(fmt('Version {version}', { version: '0.1.0' })).toBe('Version 0.1.0');
    expect(fmt('{a} {b}', { a: 1 })).toBe('1 {b}');
  });
});
