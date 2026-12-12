import type { ThemeId } from '../db/types';

export const THEMES: readonly ThemeId[] = ['nuit-rubis', 'douceur-pastel'] as const;

/** Browser/status-bar colour of each theme (<meta name="theme-color">). */
export const THEME_COLOR: Record<ThemeId, string> = {
  'nuit-rubis': '#0f0b0c',
  'douceur-pastel': '#FFF5EE',
};

/**
 * Each theme declares its colours as final with `only`: when the phone is in dark
 * mode, Chrome (and the Android app, which runs in it) would otherwise repaint
 * Douceur Pastel in dark colours by itself (« Assombrir les sites »).
 */
export const THEME_SCHEME: Record<ThemeId, 'only light' | 'only dark'> = {
  'nuit-rubis': 'only dark',
  'douceur-pastel': 'only light',
};

/** Show a theme: <html data-theme>, status-bar colour and colour scheme. */
export function applyTheme(theme: ThemeId, root: HTMLElement = document.documentElement) {
  root.dataset.theme = theme;
  document
    .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLOR[theme]);
  document
    .querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
    ?.setAttribute('content', THEME_SCHEME[theme]);
}
