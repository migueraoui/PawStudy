// Generates favicon + PWA icons from the PawStudy mark.
// Usage: npm run icons   (needs Playwright's Chromium, already available in CI images / dev containers)
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
mkdirSync(join(pub, 'icons'), { recursive: true });

import {
  EARPIECE,
  PAD,
  PAD_ROUND,
  TOES,
  TUBE_COMPACT,
  TUBE_FULL,
  TUBE_WIDTH,
} from '../src/brand/logoShapes.ts';

const toes = TOES.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join('');

/**
 * Mark centred in a 256 box on a soft diagonal gradient tile.
 * `scale` = how much of the box the mark fills.
 */
function iconSvg({ bg, pad, tube, radius, scale, compact = false }) {
  const s = (256 / 132) * scale;
  const [from, to] = bg;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/>
    </linearGradient>
    <radialGradient id="h" cx="0.25" cy="0.1" r="0.8">
      <stop offset="0" stop-color="#fff" stop-opacity="0.28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="256" height="256" rx="${radius}" fill="url(#g)"/>
  <rect width="256" height="256" rx="${radius}" fill="url(#h)"/>
  <g transform="translate(128 140) scale(${s}) translate(-6 -8)">
    <g fill="${pad}">${toes}<path d="${PAD}" stroke="${pad}" stroke-width="${PAD_ROUND}" stroke-linejoin="round"/></g>
    <path d="${compact ? TUBE_COMPACT : TUBE_FULL}" fill="none" stroke="${tube}" stroke-width="${TUBE_WIDTH}" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${EARPIECE[0]}" cy="${EARPIECE[1]}" r="${EARPIECE[2]}" fill="${tube}"/>
  </g>
</svg>`;
}

const RUBY = ['#E5484D', '#8F1720'];
const WHITE = '#FFFFFF';
const TUBE = 'rgba(255,255,255,0.72)';

const variants = {
  favicon: iconSvg({ bg: RUBY, pad: WHITE, tube: TUBE, radius: 64, scale: 0.8, compact: true }),
  app: iconSvg({ bg: RUBY, pad: WHITE, tube: TUBE, radius: 64, scale: 0.74 }),
  // Maskable: full-bleed, mark kept inside the 80 % safe circle.
  maskable: iconSvg({ bg: RUBY, pad: WHITE, tube: TUBE, radius: 0, scale: 0.56 }),
  apple: iconSvg({ bg: RUBY, pad: WHITE, tube: TUBE, radius: 0, scale: 0.7 }),
};

writeFileSync(join(pub, 'favicon.svg'), variants.favicon);

const browser = await chromium.launch();
const page = await browser.newPage();
async function png(svg, size) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${svg.replace('width="256" height="256"', `width="${size}" height="${size}"`)}</body></html>`,
  );
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}

writeFileSync(join(pub, 'icons/pwa-192.png'), await png(variants.app, 192));
writeFileSync(join(pub, 'icons/pwa-512.png'), await png(variants.app, 512));
writeFileSync(join(pub, 'icons/maskable-512.png'), await png(variants.maskable, 512));
writeFileSync(join(pub, 'icons/apple-touch-icon.png'), await png(variants.apple, 180));

// favicon.ico containing 16 px and 32 px PNG images.
const ico16 = await png(variants.favicon, 16);
const ico32 = await png(variants.favicon, 32);
await browser.close();

const images = [
  [16, ico16],
  [32, ico32],
];
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);
let offset = 6 + 16 * images.length;
const entries = images.map(([size, data]) => {
  const e = Buffer.alloc(16);
  e.writeUInt8(size, 0);
  e.writeUInt8(size, 1);
  e.writeUInt8(0, 2);
  e.writeUInt8(0, 3);
  e.writeUInt16LE(1, 4);
  e.writeUInt16LE(32, 6);
  e.writeUInt32LE(data.length, 8);
  e.writeUInt32LE(offset, 12);
  offset += data.length;
  return e;
});
writeFileSync(
  join(pub, 'favicon.ico'),
  Buffer.concat([header, ...entries, ...images.map(([, d]) => d)]),
);
console.log('Icons written to public/');
