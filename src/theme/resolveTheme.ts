import type { ThemeId } from '../db/types';

export const THEMES: readonly ThemeId[] = ['nuit-rubis', 'douceur-pastel'] as const;

export const THEME_COLOR: Record<ThemeId, string> = {
  'nuit-rubis': '#121010',
  'douceur-pastel': '#FFF8EC',
};

/** Theme actually shown: the chosen one, or the system's light/dark when « Suivre le système » is on. */
export function resolveTheme(
  chosen: ThemeId,
  followSystem: boolean,
  systemPrefersLight: boolean,
): ThemeId {
  if (!followSystem) return chosen;
  return systemPrefersLight ? 'douceur-pastel' : 'nuit-rubis';
}
