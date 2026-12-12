import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { onboard, waitForIntro } from './helpers';

const neuro = JSON.parse(
  readFileSync(
    new URL('../../content/decks/neurologique/examen-neurologique.json', import.meta.url),
    'utf8',
  ),
) as { id: string; title: string; sections: { id: string }[]; cards: Record<string, unknown>[] };

/** A new course, as scripts/upload-content.ts would publish it to Firestore. */
const cardio = {
  schemaVersion: 1,
  id: 'cardio.ic',
  title: 'Insuffisance cardiaque',
  sections: [{ id: 'bases', title: 'Les bases' }],
  cards: [
    {
      id: 'cardio.bases.definition',
      type: 'basic',
      section: 'bases',
      tags: [],
      source: { page: 1 },
      front: 'Question de test cardio ?',
      back: 'Réponse de test cardio.',
    },
  ],
};

test('new courses published in Firebase appear in the app without an update', async ({ page }) => {
  await page.addInitScript(
    ({ neuro, cardio }) => {
      const catalog = {
        schemaVersion: 1,
        modules: [
          {
            id: 'neuro',
            title: 'Neurologique',
            icon: 'brain',
            order: 1,
            decks: [{ id: neuro.id, title: neuro.title, hash: 'n1' }],
          },
          {
            id: 'cardio',
            title: 'Cardiologie',
            icon: 'heart',
            order: 2,
            decks: [{ id: cardio.id, title: cardio.title, hash: 'c1' }],
          },
        ],
      };
      localStorage.setItem(
        'ps.fake.content',
        JSON.stringify({
          catalog,
          decks: {
            [neuro.id]: { hash: 'n1', json: JSON.stringify(neuro) },
            [cardio.id]: { hash: 'c1', json: JSON.stringify(cardio) },
          },
        }),
      );
    },
    { neuro, cardio },
  );
  await onboard(page);

  await page.getByRole('link', { name: 'Decks' }).click();
  await expect(page.getByRole('heading', { name: 'Cardiologie' })).toBeVisible();
  await page.getByRole('link', { name: /Cardiologie/ }).click();
  await page.getByRole('link', { name: /Insuffisance cardiaque/ }).click();
  await expect(page.getByRole('heading', { name: 'Insuffisance cardiaque' })).toBeVisible();

  // it can be studied straight away
  await page.goto('./#/review?deck=cardio.ic');
  await waitForIntro(page);
  await expect(page.getByText('Question de test cardio ?').first()).toBeVisible();

  // and it stays after a reload (kept on the phone)
  await page.reload();
  await page.goto('./#/decks');
  await expect(page.getByRole('heading', { name: 'Cardiologie' })).toBeVisible();
});
