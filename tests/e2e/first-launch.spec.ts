import { expect, test } from '@playwright/test';
import { answerGood, onboard, signIn } from './helpers';

test('splash leads to the sign-in screen on first launch', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('progressbar', { name: 'Chargement de PawStudy' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Bienvenue sur PawStudy' })).toBeVisible({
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

test('the name is used across the app', async ({ page }) => {
  await onboard(page);
  await expect(page.getByText(/(Bonjour|Bonsoir) Ilhem/)).toBeVisible();
  // the avatar opens the account, where the name can change
  await page.getByRole('link', { name: 'Mon compte' }).click();
  await page.getByRole('button', { name: /Modifier mon prénom/ }).click();
  await page.getByLabel('Ton prénom').fill('Dr Ilhem');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByText('Dr Ilhem', { exact: true })).toBeVisible(); // saved
  await page.getByRole('link', { name: 'Accueil' }).click();
  await expect(page.getByText(/(Bonjour|Bonsoir) Dr Ilhem/)).toBeVisible();
  // and it survives a reload
  await page.reload();
  await expect(page.getByText(/(Bonjour|Bonsoir) Dr Ilhem/)).toBeVisible();
});

test('logout saves to the cloud, wipes the phone, and login brings everything back', async ({
  page,
}) => {
  await onboard(page, 'Douceur Pastel');
  await page.getByRole('link', { name: 'Réviser maintenant' }).click();
  for (let i = 0; i < 3; i++) await answerGood(page);

  await page.goto('./#/settings');
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByRole('heading', { name: 'Bienvenue sur PawStudy' })).toBeVisible();
  // the phone was emptied
  expect(await page.evaluate(() => localStorage.getItem('ps.cloudUid'))).toBeNull();

  // same account again: no name step, no tour, progress restored from the cloud
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
  await expect(page.getByText(/(Bonjour|Bonsoir) Ilhem/)).toBeVisible();
  await page.goto('./#/decks/neuro.examen');
  await expect(page.getByText(/3 vues/).first()).toBeVisible();
});

test('a wrong e-mail password shows a clear message', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('ps.skipSplash', '1'));
  await page.goto('./');
  await page.getByRole('button', { name: 'Continuer avec un e-mail' }).click();
  await page.getByLabel('E-mail').fill('nobody@example.com');
  await page.getByLabel('Mot de passe').fill('wrong-pass');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('alert')).toHaveText('E-mail ou mot de passe incorrect.');
});

test('signing in reaches the name step', async ({ page }) => {
  await signIn(page, 'Ilhem');
  await expect(page.getByRole('heading', { name: 'Choisis ton ambiance' })).toBeVisible();
});
