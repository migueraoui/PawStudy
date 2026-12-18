import { expect, test, type Page } from '@playwright/test';
import { onboard } from './helpers';

/** How many stamps are on screen, and the colours the paw is drawn with right now. */
async function pawState(page: Page) {
  return page.evaluate(() => {
    const symbol = document.querySelector('symbol#tap-paw');
    const stamps = [...document.querySelectorAll('svg > use[href="#tap-paw"]')];
    const css = (sel: string) => {
      const el = document.querySelector(sel);
      return el ? getComputedStyle(el) : null;
    };
    return {
      symbols: document.querySelectorAll('symbol#tap-paw').length,
      pool: stamps.length,
      visible: stamps.filter((u) => {
        const holder = u.parentElement?.parentElement;
        return holder ? Number(getComputedStyle(holder).opacity) > 0 : false;
      }).length,
      hasPads: !!symbol?.querySelector('.tap-paw-pads'),
      fur: css('.tap-paw-fur-mid')?.stopColor,
      hair: css('.tap-paw-hair-mid')?.stroke,
      pad: css('.tap-paw-pad-mid')?.stopColor,
      heart: css('.tap-paw-heart')?.fill,
      width: stamps[0]?.parentElement?.getAttribute('width'),
    };
  });
}

test('a tap stamps a realistic paw in the colours of the theme', async ({ page }) => {
  await onboard(page, 'Douceur Pastel');
  await page.touchscreen.tap(206, 660);
  await expect.poll(async () => (await pawState(page)).visible).toBeGreaterThan(0);
  const pastel = await pawState(page);
  expect(pastel).toMatchObject({ symbols: 1, pool: 16, hasPads: true, width: '40' });
  expect(pastel).toMatchObject({
    fur: 'rgb(233, 193, 147)',
    hair: 'rgb(233, 193, 147)',
    pad: 'rgb(239, 159, 178)',
    heart: 'rgb(255, 255, 255)',
  });

  await page.evaluate(() => (document.documentElement.dataset.theme = 'nuit-rubis'));
  await page.touchscreen.tap(206, 660);
  await expect.poll(async () => (await pawState(page)).pad).toBe('rgb(201, 64, 79)');
  expect(await pawState(page)).toMatchObject({
    fur: 'rgb(142, 138, 138)',
    heart: 'rgb(255, 241, 242)',
  });
});
