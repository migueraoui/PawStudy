let enabled = true;

export function setHapticsEnabled(on: boolean) {
  enabled = on;
}

/** Light vibration on supported phones (Android Chrome). Silently ignored elsewhere (iOS Safari). */
export function haptic(kind: 'tap' | 'rate' | 'levelUp' | 'again') {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function')
    return;
  const pattern = { tap: 8, rate: 12, again: [10, 40, 10], levelUp: [30, 60, 30] }[kind];
  try {
    navigator.vibrate(pattern);
  } catch {
    // ignore
  }
}
