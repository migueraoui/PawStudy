// Sticker paw stamped by <PawTapLayer>: a white sticker with a dark outline,
// four glossy toe beans and a main pad with a heart. Every colour comes from
// the --tap-paw-* tokens of the active theme (src/theme/themes.css).

/** toe beans: [cx, cy, rx, ry, rotation in degrees] */
const TOES: readonly (readonly [number, number, number, number, number])[] = [
  [-15, -24, 11, 13, -8],
  [15, -24, 11, 13, 8],
  [-31.5, 0, 9.5, 11.5, -24],
  [31.5, 0, 9.5, 11.5, 24],
];

/** main pad: a soft, rounded triangle */
const PAD =
  'M0 -6C8 -6 13 3 18 12C22 19 25 26 22.5 31.5C20 36 14 36.5 0 36.5C-14 36.5 -20 36 -22.5 31.5C-25 26 -22 19 -18 12C-13 3 -8 -6 0 -6Z';

/** unit heart (2 wide), scaled onto the pad */
const HEART =
  'M0 0.9C-0.3 0.65 -1 0.2 -1 -0.35C-1 -0.75 -0.7 -1 -0.4 -1C-0.2 -1 -0.05 -0.9 0 -0.75C0.05 -0.9 0.2 -1 0.4 -1C0.7 -1 1 -0.75 1 -0.35C1 0.2 0.3 0.65 0 0.9Z';

/** sticker margin around the beans, and outline width (viewBox units) */
const MARGIN = 6;
const LINE = 3;

const VIEW_W = 104;
const VIEW_H = 96;
/** on-screen width of a full-size stamp, in CSS px */
export const STICKER_WIDTH = 46;

const toeTransform = ([cx, cy, , , rot]: (typeof TOES)[number]) =>
  `transform="translate(${cx} ${cy}) rotate(${rot})"`;

/**
 * The sticker's silhouette: every bean (plus a filler that closes the gaps)
 * drawn with a thick round stroke, so the union grows by `width / 2`.
 */
const silhouette = (cls: string, width: number) =>
  `<g class="${cls}" stroke-width="${width}" stroke-linejoin="round">` +
  TOES.map((t) => `<ellipse ${toeTransform(t)} rx="${t[2]}" ry="${t[3]}"/>`).join('') +
  `<path d="${PAD}"/><ellipse cx="0" cy="-8" rx="24" ry="20"/></g>`;

/** short white glint on the upper-left edge of a bean */
const glint = (rx: number, ry: number) => {
  const k = 0.66;
  const at = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(Math.cos(a) * rx * k).toFixed(2)} ${(Math.sin(a) * ry * k).toFixed(2)}`;
  };
  return `<path class="glint" d="M${at(205)}A${(rx * k).toFixed(2)} ${(ry * k).toFixed(2)} 0 0 1 ${at(250)}"/>`;
};

/**
 * SVG markup of one sticker paw. `uid` keeps the gradient id unique, because
 * the layer keeps several stickers in the page at once.
 */
export function pawStickerSvg(uid: string | number): string {
  const grad = `tap-paw-bean-${uid}`;
  const width = STICKER_WIDTH;
  const height = Math.round((STICKER_WIDTH * VIEW_H * 10) / VIEW_W) / 10;
  return (
    `<svg viewBox="-52 -48 ${VIEW_W} ${VIEW_H}" width="${width}" height="${height}" aria-hidden="true" focusable="false">` +
    `<defs><radialGradient id="${grad}" cx=".36" cy=".3" r=".8">` +
    `<stop offset="0" class="bean-hi"/><stop offset=".42" class="bean"/>` +
    `<stop offset=".8" class="bean"/><stop offset="1" class="bean-lo"/>` +
    `</radialGradient></defs>` +
    silhouette('outline', 2 * (MARGIN + LINE)) +
    silhouette('sticker', 2 * MARGIN) +
    `<g fill="url(#${grad})">` +
    TOES.map(
      (t) => `<g ${toeTransform(t)}><ellipse rx="${t[2]}" ry="${t[3]}"/>${glint(t[2], t[3])}</g>`,
    ).join('') +
    `<path d="${PAD}"/><path class="glint" d="M-15.5 13C-12.5 6 -8.5 0 -4 -2"/></g>` +
    `<path class="heart" transform="translate(0 19) scale(7.6)" d="${HEART}"/>` +
    `</svg>`
  );
}
