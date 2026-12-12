import { expect, test, type Page } from '@playwright/test';
import { onboard } from './helpers';

/**
 * The e2e build fakes the push service (src/notifications/push.ts), and headless
 * Chromium always answers « denied »: stand in for the phone's permission prompt.
 */
function fakePermission(page: Page, answer: NotificationPermission) {
  return page.addInitScript((a) => {
    const key = 'e2e.notif';
    Object.defineProperty(Notification, 'permission', {
      get: () => sessionStorage.getItem(key) ?? 'default',
    });
    Notification.requestPermission = async () => {
      sessionStorage.setItem(key, a);
      return a;
    };
  }, answer);
}

const devices = (page: Page) =>
  page.evaluate(() => {
    const all = JSON.parse(localStorage.getItem('ps.fake.push') ?? '{}') as Record<
      string,
      Record<string, { hour: number; tz: string; enabled: boolean }>
    >;
    return Object.values(all).flatMap((d) => Object.values(d));
  });

test('the daily reminder can be turned on and off, and sign-out forgets the phone', async ({
  page,
}) => {
  await fakePermission(page, 'granted');
  await onboard(page);
  await page.goto('./#/settings');
  await expect(page.getByRole('heading', { name: 'Rappels' })).toBeVisible();
  const reminder = page.getByRole('switch', { name: /Rappel quotidien/ });
  await expect(reminder).toBeEnabled();
  await expect(reminder).not.toBeChecked();
  await expect(
    page.getByText('Chaque jour à 19 h, Dr. Paw te rappelle ta révision.'),
  ).toBeVisible();

  await reminder.check();
  await expect(reminder).toBeChecked();
  await expect.poll(() => devices(page)).toHaveLength(1);
  expect((await devices(page))[0]).toMatchObject({ hour: 19, enabled: true });

  // kept after a reload
  await page.reload();
  await expect(page.getByRole('switch', { name: /Rappel quotidien/ })).toBeChecked();

  await page.getByRole('switch', { name: /Rappel quotidien/ }).uncheck();
  await expect.poll(() => devices(page)).toHaveLength(0);

  // on again, then sign out: the next account must not get these reminders
  await page.getByRole('switch', { name: /Rappel quotidien/ }).check();
  await expect.poll(() => devices(page)).toHaveLength(1);
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByRole('heading', { name: 'Bienvenue sur PawStudy' })).toBeVisible();
  await expect.poll(() => devices(page)).toHaveLength(0);
});

test('a refused permission explains where to allow it', async ({ page }) => {
  await fakePermission(page, 'denied');
  await onboard(page);
  await page.goto('./#/settings');
  const reminder = page.getByRole('switch', { name: /Rappel quotidien/ });
  await reminder.click();
  await expect(page.getByText(/Notifications bloquées/)).toBeVisible();
  await expect(reminder).not.toBeChecked();
  await expect(reminder).toBeDisabled();
  await expect.poll(() => devices(page)).toHaveLength(0);
});

test('Android phones get the app download, but not inside the app', async ({ page }) => {
  await onboard(page);
  await page.goto('./#/settings');
  const download = page.getByRole('link', { name: 'Télécharger l’application' });
  await expect(download).toHaveAttribute(
    'href',
    'https://github.com/migueraoui/PawStudy/releases/download/android/PawStudy.apk',
  );

  // opened from the Android app (Trusted Web Activity)
  await page.goto('./?source=twa#/settings');
  await expect(page.getByRole('heading', { name: 'Rappels' })).toBeVisible();
  await expect(download).toBeHidden();
});

test('the service worker shows reminder notifications', async ({ page, request }) => {
  await page.goto('./');
  const sw = await (await request.get('./sw.js')).text();
  expect(sw).toContain('push-sw.js');
  const push = await request.get('./push-sw.js');
  expect(push.ok()).toBe(true);
  expect(await push.text()).toContain("addEventListener('push'");
});
