/**
 * Soft UI sounds synthesised with Web Audio: no audio files to download.
 * Off by default (Réglages → Sons). The AudioContext is created lazily on first use.
 */
let ctx: AudioContext | null = null;
let enabled = false;

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

function audio(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(
  freq: number,
  start: number,
  dur: number,
  type: OscillatorType = 'sine',
  gain = 0.08,
  slideTo?: number,
) {
  const a = audio();
  if (!a) return;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  const t0 = a.currentTime + start;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sounds = {
  /** short « mrrp » click */
  tap: () => tone(620, 0, 0.09, 'triangle', 0.05, 880),
  /** soft low purr */
  purr: () => {
    for (let i = 0; i < 6; i++) tone(70 + (i % 2) * 8, i * 0.07, 0.08, 'sawtooth', 0.025);
  },
  /** level-up chime */
  chime: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.35, 'sine', 0.07));
  },
  again: () => tone(330, 0, 0.18, 'sine', 0.05, 260),
};
