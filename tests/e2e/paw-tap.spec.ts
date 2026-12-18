import { expect, test, type Page } from '@playwright/test';
import { onboard } from './helpers';

/** Colours of the sticker paw that is on screen right now. */
async function stickerColours(page: Page) {
  return page.evaluate(() => {
    const svgs = [...document.querySelectorAll('svg')].filter((s) =>
      s.querySelector('radialGradient[id^="tap-paw-bean-"]'),
    );
    const shown = svgs.find((s) => Number(getComputedStyle(s.parentElement!).opacity) > 0);
    if (!shown) return null;
    const fill = (sel: string) => getComputedStyle(shown.querySelector(sel)!).fill;
    const stop = (sel: string) => getComputedStyle(shown.querySelector(sel)!).stopColor;
    return {
      pool: svgs.length,
      ids: new Set(svgs.map((s) => s.querySelector('radialGradient')!.id)).size,
      outline: fill('.outline'),
      sticker: fill('.sticker'),
      bean: stop('.bean'),
      heart: fill('.heart'),
    };
  });
}

test('a tap stamps a sticker paw in the colours of the theme', async ({ page }) => {
  await onboard(page, 'Douceur Pastel');
  await page.touchscreen.tap(206, 660);
  await expect.poll(() => stickerColours(page)).not.toBeNull();
  const pastel = (await stickerColours(page))!;
  expect(pastel.ids).toBe(pastel.pool); // one gradient per pooled sticker
  expect(pastel).toMatchObject({
    outline: 'rgb(63, 45, 47)',
    sticker: 'rgb(255, 255, 255)',
    bean: 'rgb(246, 170, 192)',
    heart: 'rgb(255, 255, 255)',
  });

  await page.evaluate(() => (document.documentElement.dataset.theme = 'nuit-rubis'));
  await page.touchscreen.tap(206, 660);
  await expect.poll(async () => (await stickerColours(page))?.outline).toBe('rgb(179, 35, 43)');
  expect(await stickerColours(page)).toMatchObject({
    sticker: 'rgb(247, 241, 241)',
    bean: 'rgb(224, 80, 90)',
  });
});
