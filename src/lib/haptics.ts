let enabled = true;

export function setHapticsEnabled(on: boolean) {
  enabled = on;
}

const PATTERNS = {
  tap: 8,
  rate: 12,
  again: [10, 40, 10],
  levelUp: [30, 60, 30],
  // boss fight
  hit: 22,
  crit: [25, 40, 35],
  hurt: [70, 40, 70],
  victory: [30, 50, 30, 50, 90],
  defeat: [140],
} as const;

export type HapticKind = keyof typeof PATTERNS;

/** Light vibration on supported phones (Android Chrome). Silently ignored elsewhere (iOS Safari). */
export function haptic(kind: HapticKind) {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function')
    return;
  try {
    const p = PATTERNS[kind];
    navigator.vibrate(typeof p === 'number' ? p : [...p]);
  } catch {
    // ignore
  }
}
