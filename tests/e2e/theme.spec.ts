import { expect, test, type Page } from '@playwright/test';
import { onboard } from './helpers';

/*
 * Ilhem's phone in dark mode, with Chrome's « Assombrir les sites » on: the same
 * engine the Android app runs in. The theme she picked must stay exactly as designed.
 */
test.use({
  colorScheme: 'dark',
  launchOptions: { args: ['--blink-settings=forceDarkModeEnabled=true'] },
});

/** Colour actually painted on screen by a full-screen layer in the theme's background. */
async function paintedBackground(page: Page): Promise<string> {
  await page.evaluate(() => {
    document.getElementById('probe')?.remove();
    const probe = document.createElement('div');
    probe.id = 'probe';
    probe.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:var(--bg)';
    document.body.append(probe);
  });
  const shot = await page.screenshot({ clip: { x: 10, y: 10, width: 1, height: 1 } });
  const rgb = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3));
  }, shot.toString('base64'));
  await page.evaluate(() => document.getElementById('probe')?.remove());
  return `rgb(${rgb.join(', ')})`;
}

const PASTEL_BG = 'rgb(255, 245, 238)'; // #fff5ee

test('Douceur Pastel stays light when the phone is in dark mode', async ({ page }) => {
  await onboard(page, 'Douceur Pastel');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'douceur-pastel');
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'only light');
  expect(await paintedBackground(page)).toBe(PASTEL_BG);

  // still Pastel from the very first paint after a restart
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'douceur-pastel');
  expect(await paintedBackground(page)).toBe(PASTEL_BG);

  // control: without « only », this browser does darken the page (so the check above is real)
  await page.evaluate(() => {
    document.documentElement.style.setProperty('color-scheme', 'light', 'important');
    document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', 'light');
  });
  expect(await paintedBackground(page)).not.toBe(PASTEL_BG);
});

test('the phone switching light/dark never changes the chosen theme', async ({ page }) => {
  await onboard(page, 'Nuit Rubis');
  const html = page.locator('html');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).toHaveAttribute('data-theme', 'nuit-rubis');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'nuit-rubis');
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'only dark');

  // she switches herself in Réglages: that, and only that, changes it
  await page.goto('./#/settings');
  await expect(page.getByRole('switch', { name: 'Suivre le système' })).toHaveCount(0);
  await expect(page.getByText(/^Ouvert dans Chrome \d+$/)).toBeVisible();
  await expect(page.getByText(/Samsung Internet assombrit/)).toHaveCount(0);
  await page.getByText('Douceur Pastel', { exact: true }).click();
  await expect(html).toHaveAttribute('data-theme', 'douceur-pastel');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'douceur-pastel');
});

test.describe('opened in Samsung Internet', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36',
  });

  test('Réglages says how to keep the theme in dark mode', async ({ page }) => {
    await onboard(page);
    await page.goto('./#/settings');
    await expect(page.getByText('Ouvert dans Samsung Internet 28')).toBeVisible();
    const note = page.getByText(/Samsung Internet assombrit/);
    await expect(note).toBeVisible();
    await expect(note.getByRole('link', { name: 'Télécharger l’application' })).toHaveAttribute(
      'href',
      /PawStudy\.apk$/,
    );
  });
});
