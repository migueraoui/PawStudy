// Flat geometric PawStudy mark, shared by <LogoMark> and scripts/make-icons.mjs.
// Plain data only (no types) so Node can import it directly.
// Coordinates live in viewBox "-60 -66 132 116".

/** four toe beans: [cx, cy, r] */
export const TOES = [
  [-32, -28, 10],
  [-12, -45, 10.5],
  [12, -45, 10.5],
  [32, -28, 10],
];

/** main pad: a triangle drawn with a thick round-joined stroke = rounded triangle */
export const PAD = 'M-16 9 L0 -13 L16 9 Z';
export const PAD_ROUND = 24;

/** stethoscope tube; the full version ends in a heartbeat line */
export const TUBE_COMPACT = 'M-46 -6 C-52 24 -26 44 2 42 C18 41 28 36 32 30';
export const TUBE_FULL = `${TUBE_COMPACT} L38 30 L42 22 L47 40 L52 16 L56 30 L64 30`;
export const TUBE_WIDTH = 6;

/** earpiece: [cx, cy, r] */
export const EARPIECE = [-46, -11, 5.5];
