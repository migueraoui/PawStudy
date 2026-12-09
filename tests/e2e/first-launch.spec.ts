import { expect, test } from '@playwright/test';
import { answerGood, onboard } from './helpers';

test('splash leads to the welcome screen on first launch', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('progressbar', { name: 'Chargement de PawStudy' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Choisis ton ambiance' })).toBeVisible({
    timeout: 10_000,
  });
});

test('first launch → theme → review 5 cards → reload keeps progress', async ({ page }) => {
  await onboard(page, 'Douceur Pastel');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'douceur-pastel');

  await page.getByRole('link', { name: 'Réviser maintenant' }).click();
  for (let i = 0; i < 5; i++) await answerGood(page);

  await page.reload();
  // no welcome again, theme kept from the first paint
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'douceur-pastel');
  await page.goto('./#/decks/neuro.examen');
  await expect(page.getByText(/5 vues/).first()).toBeVisible();
  await page.goto('./#/stats');
  await expect(page.getByText('Révisions sur 30 jours')).toBeVisible();
});
