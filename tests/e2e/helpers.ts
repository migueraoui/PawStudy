import { expect, type Page } from '@playwright/test';

/** Skip the splash (it has its own test) and finish onboarding with the given theme. */
export async function onboard(page: Page, theme: 'Nuit Rubis' | 'Douceur Pastel' = 'Nuit Rubis') {
  await page.addInitScript(() => sessionStorage.setItem('ps.skipSplash', '1'));
  await page.goto('./');
  await expect(page).toHaveURL(/#\/welcome/);
  await page.getByText(theme, { exact: true }).click();
  await page.getByRole('button', { name: /Commencer/ }).click();
  await page.getByRole('button', { name: 'Suivant' }).click();
  await page.getByRole('button', { name: 'Suivant' }).click();
  await page.getByRole('button', { name: "C'est parti !" }).click();
  await expect(page.getByRole('link', { name: 'Réviser maintenant' })).toBeVisible();
}

/** Answer the card on screen with « Bien », whatever its type. */
export async function answerGood(page: Page) {
  const show = page.getByRole('button', { name: /Afficher la réponse|Valider/ });
  await expect(show).toBeVisible();
  if ((await show.textContent())?.includes('Valider')) {
    await page.locator('label[data-state]').first().click();
  }
  await show.click();
  const good = page.getByRole('button', { name: /^Bien/ });
  await expect(good).toBeVisible();
  await good.click();
  // wait for the next card (or the summary) to settle
  await expect(good).toBeHidden();
}
