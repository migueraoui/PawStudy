import { expect, type Page } from '@playwright/test';

/** Skip the splash (it has its own test), sign in with (fake) Google and type a name. */
export async function signIn(page: Page, name = 'Ilhem') {
  await page.addInitScript(() => sessionStorage.setItem('ps.skipSplash', '1'));
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Bienvenue sur PawStudy' })).toBeVisible();
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
  const input = page.getByLabel('Ton prénom');
  await expect(input).toBeVisible();
  await expect(input).toHaveValue('Ilhem'); // prefilled from the Google account
  await input.fill(name);
  await page.getByRole('button', { name: 'Continuer' }).click();
}

/** First launch: sign in, name, theme, tour → home. */
export async function onboard(page: Page, theme: 'Nuit Rubis' | 'Douceur Pastel' = 'Nuit Rubis') {
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Choisis ton ambiance' })).toBeVisible();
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

/** The « C'est parti ! » intro plays before the first question; wait until it has gone. */
export async function waitForIntro(page: Page) {
  await expect(page.getByRole('status', { name: 'C’est parti !' })).toBeHidden({ timeout: 6000 });
}

/** Home → Réviser maintenant → Neurologique → first course → intro → first card. */
export async function startReview(page: Page) {
  await page.getByRole('link', { name: 'Réviser maintenant' }).click();
  await expect(page.getByRole('heading', { name: 'Réviser', exact: true })).toBeVisible();
  await page.getByRole('link', { name: /Neurologique/ }).click();
  await page.getByRole('link', { name: /examen neurologique/ }).click();
  await waitForIntro(page);
}
