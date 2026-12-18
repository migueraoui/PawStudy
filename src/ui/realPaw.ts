// Realistic cat paw (seen from below) stamped by <PawTapLayer>: soft fur with
// fluffy tips around four toe pads and a three-lobed main pad with a heart.
// The paw is drawn once, as an SVG <symbol>, and every stamp is a <use> of it.
// Every colour comes from the --tap-paw-* tokens of the active theme
// (src/theme/themes.css), through the tap-paw-* classes of PawTapLayer.module.css.

export const PAW_SYMBOL_ID = 'tap-paw';
const PAD_GRADIENT_ID = 'tap-paw-pad';
const FUR_GRADIENT_ID = 'tap-paw-fur';
const SHEEN_GRADIENT_ID = 'tap-paw-sheen';

const VIEW_BOX = '-50 -52 100 98';
const VIEW_W = 100;
const VIEW_H = 98;
/** on-screen width of a full-size stamp, in CSS px */
export const PAW_WIDTH = 40;

type Ellipse = readonly [cx: number, cy: number, rx: number, ry: number];

/** toe pads: [cx, cy, rx, ry, rotation in degrees] */
const TOES: readonly (readonly [number, number, number, number, number])[] = [
  [-26, -13, 7.6, 9.2, -32],
  [-9.5, -28, 8.4, 10.2, -9],
  [9.5, -28, 8.4, 10.2, 9],
  [26, -13, 7.6, 9.2, 32],
];

/** main pad: rounded dome on top, three lobes at the bottom */
const PAD =
  'M0 -3C7 -3 12 2 16.5 8.5C20.5 14 23 19 22 24C21 29 17 31 13 30.5C10 30 8.5 27.5 6.5 27.5C5 30 3 31.5 0 31.5C-3 31.5 -5 30 -6.5 27.5C-8.5 27.5 -10 30 -13 30.5C-17 31 -21 29 -22 24C-23 19 -20.5 14 -16.5 8.5C-12 2 -7 -3 0 -3Z';

/** unit heart (2 wide), scaled into the middle of the main pad */
const HEART =
  'M0 0.9C-0.3 0.65 -1 0.2 -1 -0.35C-1 -0.75 -0.7 -1 -0.4 -1C-0.2 -1 -0.05 -0.9 0 -0.75C0.05 -0.9 0.2 -1 0.4 -1C0.7 -1 1 -0.75 1 -0.35C1 0.2 0.3 0.65 0 0.9Z';

/** the furry part of the paw: a union of ellipses */
const FUR: readonly Ellipse[] = [
  [-26, -13, 15, 16],
  [-9.5, -28, 15.5, 17],
  [9.5, -28, 15.5, 17],
  [26, -13, 15, 16],
  [0, 15, 29, 24],
  [0, -8, 28, 22],
];

/** pads as ellipses, to keep fur strands off them */
const PADS: readonly Ellipse[] = [
  ...TOES.map(([cx, cy, rx, ry]): Ellipse => [cx, cy, Math.max(rx, ry), Math.max(rx, ry)]),
  [0, 15, 20, 16],
];

const inside = (x: number, y: number, list: readonly Ellipse[], grow = 0) =>
  list.some(
    ([cx, cy, rx, ry]) => ((x - cx) / (rx + grow)) ** 2 + ((y - cy) / (ry + grow)) ** 2 < 1,
  );

/** small seeded PRNG (mulberry32): the fur is the same on every load */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Tone = 'tip' | 'light' | 'mid' | 'dark';

/** Fur strands, as one path per tone (a few thousand characters each). */
function furStrands(): Record<Tone, string> {
  const rand = seeded(7);
  const n1 = (v: number) => v.toFixed(1);
  const out: Record<Tone, string[]> = { tip: [], light: [], mid: [], dark: [] };
  const strand = (
    tone: Tone,
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
  ) => out[tone].push(`M${n1(x0)} ${n1(y0)}Q${n1(cx)} ${n1(cy)} ${n1(x1)} ${n1(y1)}`);

  // the outline of the fur: points on each ellipse that no other ellipse covers
  const edge = (
    perUnit: number,
    jitter: boolean,
    draw: (x: number, y: number, nx: number, ny: number) => void,
  ) => {
    for (const e of FUR) {
      const [cx, cy, rx, ry] = e;
      const others = FUR.filter((o) => o !== e);
      const count = Math.round((rx + ry) * perUnit);
      for (let i = 0; i < count; i++) {
        const a = jitter ? rand() * Math.PI * 2 : (i / count) * Math.PI * 2 + rand() * 0.08;
        const x = cx + Math.cos(a) * rx;
        const y = cy + Math.sin(a) * ry;
        if (inside(x, y, others, -0.5)) continue;
        const nx = Math.cos(a) / rx;
        const ny = Math.sin(a) / ry;
        const len = Math.hypot(nx, ny);
        draw(x, y, nx / len, ny / len);
      }
    }
  };

  // combed edge strands, from inside the fur to just past its outline
  edge(5.5, false, (x, y, nx, ny) => {
    const v = rand();
    const tone: Tone = v < 0.42 ? 'light' : v < 0.86 ? 'mid' : 'dark';
    const back = 2 + rand() * 3;
    const reach = 0.6 + rand() * 1.9;
    const side = 0.6 + rand() * 1.2;
    const x0 = x - nx * back;
    const y0 = y - ny * back;
    const x1 = x + nx * reach - ny * side;
    const y1 = y + ny * reach + nx * side;
    strand(tone, x0, y0, (x0 + x1) / 2 + ny * 0.6, (y0 + y1) / 2 - nx * 0.6, x1, y1);
  });

  // fine, fluffy tips just outside the outline
  edge(3, true, (x, y, nx, ny) => {
    const len = 1.2 + rand() * 2.2;
    const side = 0.8 + rand();
    const x0 = x - nx * 0.5;
    const y0 = y - ny * 0.5;
    const x1 = x + nx * len - ny * side;
    const y1 = y + ny * len + nx * side;
    strand('tip', x0, y0, (x0 + x1) / 2 + ny * 0.5, (y0 + y1) / 2 - nx * 0.5, x1, y1);
  });

  // short strands between the pads, combed away from the centre of the paw
  for (let placed = 0, tries = 0; placed < 320 && tries < 20000; tries++) {
    const x = (rand() - 0.5) * 84;
    const y = -48 + rand() * 90;
    if (!inside(x, y, FUR, -1.5) || inside(x, y, PADS, 0.6)) continue;
    const a = Math.atan2(y - 2, x) + 0.25 + (rand() - 0.5) * 0.5;
    const len = 1.2 + rand() * 1.6;
    const x1 = x + Math.cos(a) * len;
    const y1 = y + Math.sin(a) * len;
    const mx = (x + x1) / 2 - Math.sin(a) * 0.5;
    const my = (y + y1) / 2 + Math.cos(a) * 0.5;
    strand(rand() < 0.55 ? 'light' : 'mid', x, y, mx, my, x1, y1);
    placed++;
  }

  return {
    tip: out.tip.join(''),
    light: out.light.join(''),
    mid: out.mid.join(''),
    dark: out.dark.join(''),
  };
}

const toe = ([cx, cy, rx, ry, rot]: (typeof TOES)[number]) =>
  `<ellipse transform="translate(${cx} ${cy}) rotate(${rot})" rx="${rx}" ry="${ry}"/>`;

/** soft highlight on the upper-left of a toe pad */
const toeSheen = ([cx, cy, rx, ry, rot]: (typeof TOES)[number]) =>
  `<ellipse transform="translate(${cx} ${cy}) rotate(${rot}) translate(${-rx * 0.25} ${-ry * 0.3})" rx="${(rx * 0.55).toFixed(2)}" ry="${(ry * 0.45).toFixed(2)}"/>`;

let sprite: string | null = null;

/**
 * Hidden SVG holding the paw <symbol> and its gradients. Put it in the page
 * once; each stamp then only needs `pawStampSvg()`.
 */
export function pawSpriteSvg(): string {
  if (sprite) return sprite;
  const hair = furStrands();
  const pads = TOES.map(toe).join('') + `<path d="${PAD}"/>`;
  sprite =
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>` +
    `<radialGradient id="${FUR_GRADIENT_ID}" cx=".5" cy=".42" r=".62">` +
    `<stop offset="0" class="tap-paw-fur-in"/><stop offset=".75" class="tap-paw-fur-mid"/>` +
    `<stop offset="1" class="tap-paw-fur-out"/></radialGradient>` +
    `<radialGradient id="${PAD_GRADIENT_ID}" cx=".42" cy=".36" r=".72">` +
    `<stop offset="0" class="tap-paw-pad-hi"/><stop offset=".6" class="tap-paw-pad-mid"/>` +
    `<stop offset="1" class="tap-paw-pad-lo"/></radialGradient>` +
    `<radialGradient id="${SHEEN_GRADIENT_ID}">` +
    `<stop offset="0" stop-color="#fff" stop-opacity=".55"/>` +
    `<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
    `<symbol id="${PAW_SYMBOL_ID}" viewBox="${VIEW_BOX}">` +
    `<g fill="url(#${FUR_GRADIENT_ID})">` +
    FUR.map(([cx, cy, rx, ry]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`).join(
      '',
    ) +
    `</g><g fill="none" stroke-linecap="round">` +
    `<path class="tap-paw-hair-tip" d="${hair.tip}"/>` +
    `<path class="tap-paw-hair-dark" d="${hair.dark}"/>` +
    `<path class="tap-paw-hair-mid" d="${hair.mid}"/>` +
    `<path class="tap-paw-hair-light" d="${hair.light}"/></g>` +
    `<g class="tap-paw-crease" fill="none" stroke-width="2.2" stroke-linejoin="round">${pads}</g>` +
    `<g class="tap-paw-pads" fill="url(#${PAD_GRADIENT_ID})">${pads}</g>` +
    `<g fill="url(#${SHEEN_GRADIENT_ID})">${TOES.map(toeSheen).join('')}` +
    `<ellipse cx="-9" cy="6" rx="7" ry="4.5" transform="rotate(-35 -9 6)"/></g>` +
    // heart in the middle of the main pad, softly pressed in
    `<path class="tap-paw-heart-shade" transform="translate(0 17.8) scale(6.6)" d="${HEART}"/>` +
    `<path class="tap-paw-heart" transform="translate(0 17) scale(6.6)" d="${HEART}"/>` +
    `</symbol></defs></svg>`;
  return sprite;
}

/** One stamp: a full-size <use> of the paw symbol. */
export function pawStampSvg(): string {
  const height = Math.round((PAW_WIDTH * VIEW_H * 10) / VIEW_W) / 10;
  return (
    `<svg width="${PAW_WIDTH}" height="${height}" aria-hidden="true" focusable="false">` +
    `<use href="#${PAW_SYMBOL_ID}" width="100%" height="100%"/></svg>`
  );
}
