import { expect, test } from '@playwright/test';
import { onboard } from './helpers';

test('Decks: modules first, courses one tap away, search and filters', async ({ page }) => {
  await onboard(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Decks' }).click();

  // the top level only lists modules
  await expect(page.getByRole('heading', { name: 'Neurologique' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Syndrome vestibulaire/ })).toHaveCount(0);

  // search without accents, by notion: a section of a course is enough
  const search = page.getByRole('searchbox');
  await search.fill('glasgow');
  await expect(page.getByText('1 résultat', { exact: true })).toBeVisible();
  const hit = page.getByRole('link', { name: /Troubles de la conscience/ });
  await expect(hit).toContainText('Score de Glasgow');
  await expect(hit.locator('mark')).toHaveText('Glasgow');

  await search.fill('cephalee');
  await expect(page.getByRole('link', { name: /Céphalées et migraines/ })).toBeVisible();

  await search.fill('zzzz');
  await expect(page.getByText('Aucun résultat pour « zzzz »')).toBeVisible();
  await page.getByRole('button', { name: 'Effacer la recherche' }).click();
  await expect(search).toHaveValue('');

  // the module page: all fourteen courses, its own search and filters
  await page.getByRole('link', { name: /Neurologique/ }).click();
  await expect(page).toHaveURL(/#\/decks\/m\/neuro$/);
  const courses = page.locator('a[href*="#/decks/neuro."]');
  await expect(courses).toHaveCount(14);
  await page.getByRole('searchbox').fill('rachis');
  await expect(courses).toHaveCount(1);
  await page.getByRole('searchbox').fill('');

  const fresh = page.getByRole('button', { name: /Nouveaux/ });
  await fresh.click();
  await expect(fresh).toHaveAttribute('aria-pressed', 'true');
  await expect(courses).toHaveCount(14); // nothing studied yet
  await page.getByRole('button', { name: /À revoir/ }).click();
  await expect(page.getByText('Aucun cours dans ce filtre pour le moment.')).toBeVisible();
  await page.getByRole('button', { name: /^Tous/ }).click();

  // a course, then back to its module
  await page.getByRole('link', { name: /Syndrome cérébelleux/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Syndrome cérébelleux/ })).toBeVisible();
  await page.getByRole('link', { name: 'Neurologique' }).click();
  await expect(page).toHaveURL(/#\/decks\/m\/neuro$/);
});

test('each screen keeps its own scroll position', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await onboard(page);
  const nav = page.getByRole('navigation');

  await nav.getByRole('link', { name: 'Réviser' }).click();
  await page.getByRole('link', { name: /Neurologique/ }).click();
  await expect(page.getByRole('link', { name: /Cours 14/ })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 500));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(500);

  // another tab opens at its own position (the top), not Réviser's
  await nav.getByRole('link', { name: 'Decks' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Decks' })).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // Réviser reopens on the module, where it was left
  await nav.getByRole('link', { name: 'Réviser' }).click();
  await expect(page).toHaveURL(/#\/study\/neuro/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(500);

  // tapping the tab you are on goes back to its first screen
  await nav.getByRole('link', { name: 'Réviser' }).click();
  await expect(page).toHaveURL(/#\/study$/);
});
