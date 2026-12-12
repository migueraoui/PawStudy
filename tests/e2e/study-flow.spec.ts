import { expect, test } from '@playwright/test';
import { onboard, waitForIntro } from './helpers';

test('Réviser asks for a module, then plays the intro before the first question', async ({
  page,
}) => {
  await onboard(page);
  // the tab bar's Réviser opens the picker, not a session
  await page.getByRole('navigation').getByRole('link', { name: 'Réviser' }).click();
  await expect(page).toHaveURL(/#\/study/);
  await expect(page.getByRole('heading', { name: 'Neurologique' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Cardiologie' })).toBeVisible();
  await expect(page.getByText('Bientôt').first()).toBeVisible();

  // a module opens its own page with its courses (no long page of every course)
  await expect(page.getByRole('link', { name: /examen neurologique/ })).toHaveCount(0);
  await page.getByRole('link', { name: /Neurologique/ }).click();
  await expect(page).toHaveURL(/#\/study\/neuro/);
  await expect(page.getByRole('heading', { level: 1, name: 'Neurologique' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Cours 14/ })).toBeVisible();

  // study / free review switch
  const cram = page.getByRole('radio', { name: /Révision libre/ });
  await cram.click();
  await expect(cram).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('link', { name: /examen neurologique/ })).toHaveAttribute(
    'href',
    /mode=cram/,
  );
  await page.getByRole('radio', { name: /Séance du jour/ }).click();

  await page.getByRole('link', { name: /examen neurologique/ }).click();
  const intro = page.getByRole('status', { name: 'C’est parti !' });
  await expect(intro).toBeVisible();
  await expect(intro).toContainText('Prête, Ilhem ?');
  await expect(intro).toContainText('20 cartes au programme');
  await waitForIntro(page);
  await expect(page.getByRole('button', { name: /Afficher la réponse|Valider/ })).toBeVisible();
});

test('a tap skips the intro', async ({ page }) => {
  await onboard(page);
  await page.goto('./#/review?deck=neuro.examen');
  const intro = page.getByRole('status', { name: 'C’est parti !' });
  await expect(intro).toBeVisible();
  await page.mouse.click(10, 10);
  await expect(intro).toBeHidden({ timeout: 1000 });
});

test('a review link without a deck goes to the picker', async ({ page }) => {
  await onboard(page);
  await page.goto('./#/review');
  await expect(page).toHaveURL(/#\/study$/);
});

test('Dr. Paw reacts to a rating long enough to be noticed', async ({ page }) => {
  await onboard(page);
  await page.goto('./#/review?deck=neuro.examen&mode=cram');
  await waitForIntro(page);
  const show = page.getByRole('button', { name: /Afficher la réponse|Valider/ });
  await expect(show).toBeVisible();
  if ((await show.textContent())?.includes('Valider')) {
    await page.locator('label[data-state]').first().click();
  }
  await show.click();
  await page.getByRole('button', { name: /^Facile/ }).click();
  const bubble = page.getByText('Trop facile ! ✨');
  await expect(bubble).toBeVisible();
  await page.waitForTimeout(1800);
  await expect(bubble).toBeVisible(); // still there after 1.8 s
  await expect(bubble).toBeHidden({ timeout: 3000 });
});
