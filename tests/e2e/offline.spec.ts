import { expect, test } from '@playwright/test';
import { onboard } from './helpers';

test('works offline once installed', async ({ page, context }) => {
  await onboard(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // the SW controls the page after a reload
  await page.reload();
  await expect(page.getByRole('link', { name: 'Réviser maintenant' })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('link', { name: 'Réviser maintenant' })).toBeVisible();
  await page.getByRole('link', { name: 'Réviser maintenant' }).click();
  await expect(page.getByRole('button', { name: /Afficher la réponse|Valider/ })).toBeVisible();
});
