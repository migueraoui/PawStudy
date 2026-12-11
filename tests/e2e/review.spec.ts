import { expect, test } from '@playwright/test';
import { onboard, startReview, waitForIntro } from './helpers';

test('keyboard: Space flips, 3 rates, Z undoes', async ({ page }) => {
  await onboard(page);
  await startReview(page);
  const show = page.getByRole('button', { name: 'Afficher la réponse' });
  await expect(show).toBeVisible();
  const question = await page.locator('[role=group]').first().innerText();

  await page.locator('body').press('Space');
  await expect(page.getByRole('button', { name: /^Bien/ })).toBeVisible();
  await page.keyboard.press('3');
  await expect(page.getByRole('button', { name: /^Bien/ })).toBeHidden();
  // next card is in place (the cat transition has finished)
  await expect(page.getByRole('button', { name: /Afficher la réponse|Valider/ })).toBeVisible();

  await page.keyboard.press('z');
  await expect(page.getByRole('status').filter({ hasText: 'Carte restaurée' })).toBeVisible();
  await expect(page.locator('[role=group]').first()).toContainText(question.split('\n')[0] ?? '');
});

test('QCM: choose, validate, suggested rating', async ({ page }) => {
  await onboard(page);
  await page.goto('./#/review?deck=neuro.examen&section=motricite&mode=cram');
  await waitForIntro(page);
  // cram mode shuffles: skip forward until a QCM shows up
  for (let i = 0; i < 25; i++) {
    const validate = page.getByRole('button', { name: 'Valider' });
    const show = page.getByRole('button', { name: 'Afficher la réponse' });
    await expect(validate.or(show)).toBeVisible();
    if (await validate.isVisible()) {
      await page.locator('label[data-state]').first().click();
      await validate.click();
      await expect(page.getByText('Note proposée, tu peux la changer')).toBeVisible();
      return;
    }
    await show.click();
    await page.getByRole('button', { name: /^Bien/ }).click();
  }
  throw new Error('no QCM met');
});
