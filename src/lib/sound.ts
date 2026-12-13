/**
 * Soft UI sounds synthesised with Web Audio: no audio files to download.
 * Off by default (Réglages → Sons, or the 🔊 button of a boss fight). The
 * AudioContext is created lazily on first use.
 */
let ctx: AudioContext | null = null;
let enabled = false;
let noiseBuffer: AudioBuffer | null = null;

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

export function soundEnabled(): boolean {
  return enabled;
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

/** Filtered white noise: whooshes, thumps and swishes. */
function noise(start: number, dur: number, gain: number, freq: number, type: BiquadFilterType) {
  const a = audio();
  if (!a) return;
  if (!noiseBuffer) {
    noiseBuffer = a.createBuffer(1, Math.floor(a.sampleRate * 0.6), a.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = a.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = a.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  const g = a.createGain();
  const t0 = a.currentTime + start;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(a.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

/** A cat « miaou »: rising then falling pitch with a soft second voice. */
function meow(start: number, pitch = 1) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + start;
  for (const [mult, gain, type] of [
    [1, 0.07, 'triangle'],
    [2, 0.018, 'sine'],
  ] as const) {
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(480 * pitch * mult, t0);
    osc.frequency.exponentialRampToValueAtTime(820 * pitch * mult, t0 + 0.14);
    osc.frequency.exponentialRampToValueAtTime(430 * pitch * mult, t0 + 0.5);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.05);
    g.gain.setValueAtTime(gain, t0 + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
    osc.connect(g).connect(a.destination);
    osc.start(t0);
    osc.stop(t0 + 0.6);
  }
}

const hitThump = (at: number) => {
  tone(170, at, 0.16, 'sine', 0.14, 55);
  noise(at, 0.1, 0.09, 900, 'lowpass');
  tone(1250, at, 0.05, 'square', 0.02);
};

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
  /** a QCM option ticked */
  select: () => tone(900, 0, 0.05, 'sine', 0.035, 1100),
  /** the card turns over */
  flip: () => noise(0, 0.14, 0.05, 1800, 'bandpass'),
  /** QCM checked: right answer */
  correct: () => {
    tone(784, 0, 0.12, 'triangle', 0.05);
    tone(1175, 0.09, 0.2, 'triangle', 0.05);
  },
  /** QCM checked: wrong answer (soft, not a buzzer) */
  wrong: () => {
    tone(311, 0, 0.14, 'triangle', 0.05);
    tone(262, 0.12, 0.22, 'triangle', 0.05, 233);
  },
  /** achievement unlocked: little sparkling arpeggio */
  achievement: () => {
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.07, 0.3, 'triangle', 0.05));
  },

  // ── Dr. Paw on the home screen ──
  meow: (pitch = 1) => meow(0, pitch),
  giggle: () => {
    [700, 920, 760, 1000, 820, 1080].forEach((f, i) => tone(f, i * 0.06, 0.07, 'triangle', 0.05));
  },
  /** a heart fills up */
  heart: (i = 0) => tone(660 + i * 110, i * 0.12, 0.16, 'sine', 0.06, 990 + i * 110),

  // ── boss fight ──
  bossAppear: () => {
    tone(55, 0, 1.1, 'sawtooth', 0.05, 42);
    noise(0, 0.9, 0.05, 300, 'lowpass');
    [196, 185, 147].forEach((f, i) => tone(f, 0.35 + i * 0.22, 0.3, 'square', 0.03));
  },
  fightStart: () => {
    [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.07, 0.18, 'square', 0.03));
    noise(0.28, 0.12, 0.06, 2000, 'highpass');
  },
  /** Dr. Paw's swing, then the impact 0.3 s later (in time with the paw that flies) */
  strike: (crit: boolean) => {
    noise(0, 0.22, 0.05, 1500, 'bandpass');
    hitThump(0.3);
    if (crit) {
      hitThump(0.42);
      [1319, 1568, 2093].forEach((f, i) => tone(f, 0.45 + i * 0.06, 0.25, 'triangle', 0.045));
    }
  },
  /** the boss lunges and hits back */
  counter: () => {
    noise(0, 0.25, 0.05, 600, 'bandpass');
    tone(220, 0.3, 0.3, 'sawtooth', 0.06, 100);
    noise(0.3, 0.18, 0.08, 400, 'lowpass');
  },
  bossLaugh: () => {
    [200, 175, 150].forEach((f, i) => tone(f, i * 0.16, 0.12, 'square', 0.03, f * 0.85));
  },
  victory: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.22, 'triangle', 0.06));
    [523, 659, 784].forEach((f) => tone(f, 0.5, 0.8, 'triangle', 0.04));
    tone(1047, 0.5, 0.8, 'sine', 0.04);
  },
  defeat: () => {
    [
      [392, 370],
      [370, 349],
      [349, 330],
      [330, 247],
    ].forEach(([from, to], i) =>
      tone(from as number, i * 0.32, i === 3 ? 0.8 : 0.3, 'sawtooth', 0.035, to),
    );
  },
  /** one result star lands (pitch rises with each) */
  star: (i: number) => {
    tone(880 + i * 220, 0, 0.25, 'triangle', 0.06, 1320 + i * 220);
    noise(0, 0.08, 0.03, 4000, 'highpass');
  },
};
