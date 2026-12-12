import { afterEach, describe, expect, it } from 'vitest';
import { THEME_COLOR, THEME_SCHEME, applyTheme } from '../../src/theme/themeMeta';
import { fmt } from '../../src/i18n';

describe('applyTheme', () => {
  afterEach(() => document.head.querySelectorAll('meta').forEach((m) => m.remove()));

  it('shows the chosen theme and locks its colour scheme', () => {
    document.head.innerHTML =
      '<meta name="theme-color" content="#000" /><meta name="color-scheme" content="only dark" />';
    applyTheme('douceur-pastel');
    expect(document.documentElement.dataset.theme).toBe('douceur-pastel');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLOR['douceur-pastel'],
    );
    expect(document.querySelector('meta[name="color-scheme"]')?.getAttribute('content')).toBe(
      'only light',
    );
    applyTheme('nuit-rubis');
    expect(document.documentElement.dataset.theme).toBe('nuit-rubis');
    expect(document.querySelector('meta[name="color-scheme"]')?.getAttribute('content')).toBe(
      'only dark',
    );
  });

  it('never lets the browser recolour a theme', () => {
    // « only » is what stops Chrome's « Assombrir les sites » on the phone
    expect(Object.values(THEME_SCHEME).every((s) => s.startsWith('only '))).toBe(true);
  });
});

describe('fmt', () => {
  it('replaces placeholders and keeps unknown ones', () => {
    expect(fmt('Version {version}', { version: '0.1.0' })).toBe('Version 0.1.0');
    expect(fmt('{a} {b}', { a: 1 })).toBe('1 {b}');
  });
});
