// Generates favicon + PWA icons from the PawStudy mark.
// Usage: npm run icons   (needs Playwright's Chromium, already available in CI images / dev containers)
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
mkdirSync(join(pub, 'icons'), { recursive: true });

const PADS = `
  <ellipse cx="-30" cy="-34" rx="9" ry="12" transform="rotate(-25 -30 -34)"/>
  <ellipse cx="-11" cy="-48" rx="9" ry="12" transform="rotate(-8 -11 -48)"/>
  <ellipse cx="11" cy="-48" rx="9" ry="12" transform="rotate(8 11 -48)"/>
  <ellipse cx="30" cy="-34" rx="9" ry="12" transform="rotate(25 30 -34)"/>
  <path d="M0 26 C-30 6 -36 -12 -24 -20 C-14 -26 -4 -20 0 -12 C4 -20 14 -26 24 -20 C36 -12 30 6 0 26 Z"/>`;
const TUBE_FULL =
  'M-44 -6 C-50 26 -22 46 6 44 C22 43 30 38 34 32 L40 32 L44 24 L49 42 L54 18 L58 32 L66 32';
const TUBE_COMPACT = 'M-44 -6 C-50 26 -22 46 6 44 C22 43 30 38 34 32';

/** mark centred in a 256 box; `scale` = how much of the box the mark fills */
function iconSvg({ bg, pad, tube, radius, scale, compact = false }) {
  const s = (256 / 132) * scale;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  ${bg ? `<rect width="256" height="256" rx="${radius}" fill="${bg}"/>` : ''}
  <g transform="translate(128 140) scale(${s}) translate(-6 -8)">
    <g fill="${pad}">${PADS}</g>
    <g fill="none" stroke="${tube}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
      <path d="${compact ? TUBE_COMPACT : TUBE_FULL}"/><circle cx="-44" cy="-10" r="5"/>
    </g>
  </g>
</svg>`;
}

const DARK = '#121010';
const RED = '#B3232B';
const SILVER = '#C7C7C7';

const variants = {
  favicon: iconSvg({ bg: DARK, pad: RED, tube: SILVER, radius: 56, scale: 0.76, compact: true }),
  app: iconSvg({ bg: DARK, pad: RED, tube: SILVER, radius: 56, scale: 0.78 }),
  // Maskable: full-bleed, mark kept inside the 80 % safe circle.
  maskable: iconSvg({ bg: RED, pad: '#FFFFFF', tube: '#F2D9D9', radius: 0, scale: 0.58 }),
  apple: iconSvg({ bg: DARK, pad: RED, tube: SILVER, radius: 0, scale: 0.72 }),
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
