import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { deckItems } from '../../src/content/items';
import type { DeckFile, QcmCard } from '../../src/content/types';
import { addDaysKey, studyDayKey } from '../../src/lib/date';

/*
 * The update that splits Neurologique into parts (Sémiologie, Radiologie,
 * Physiopathologie): a student who studied before keeps every number, and the
 * new courses play like the others (sections, boss).
 */
const read = (file: string) =>
  JSON.parse(
    readFileSync(new URL(`../../content/decks/neurologique/${file}`, import.meta.url), 'utf8'),
  ) as DeckFile;
const vestibulaire = read('syndrome-vestibulaire.json');
const douleur = read('la-douleur.json');

const today = studyDayKey();
const due = new Date(Date.now() + 20 * 86_400_000).toISOString();
const reviewed = (deck: DeckFile) =>
  deckItems(deck).map((i) => ({
    itemId: i.itemId,
    deckId: deck.id,
    section: i.section,
    suspended: false,
    orphaned: false,
    due,
    stability: 25,
    difficulty: 5,
    elapsed_days: 4,
    scheduled_days: 20,
    learning_steps: 0,
    reps: 4,
    lapses: 0,
    state: 2, // Review
    last_review: new Date(Date.now() - 4 * 86_400_000).toISOString(),
  }));

const cloud = {
  'google-ilhem': {
    main: {
      v: 1,
      updatedAt: Date.now(),
      profile: {
        key: 'me',
        xp: 2480,
        level: 4,
        streak: 12,
        bestStreak: 15,
        lastStudyDay: addDaysKey(today, -1),
        freezeTokens: 1,
        achievements: {
          'first-review': '2026-10-01T10:00:00.000Z',
          'boss-first': '2026-12-13T09:00:00.000Z',
          'boss:neuro.vestibulaire:3': '2026-12-13T09:00:00.000Z',
        },
        totalReviews: 912,
        bonusDay: addDaysKey(today, -1),
        name: 'Ilhem',
        nameAt: 1,
      },
      settings: {
        key: 'app',
        theme: 'nuit-rubis',
        followSystem: false,
        newPerDay: 20,
        maxReviewsPerDay: 200,
        retention: 0.9,
        learningSteps: ['1m', '10m'],
        relearningSteps: ['10m'],
        transitions: 'full',
        reduceMotion: false,
        mascotAnimated: true,
        sound: false,
        haptics: true,
        hasSeenWelcome: true,
        settingsAt: 1,
      },
      // studied before the update: Cours 6 (Sémiologie), and La douleur since
      progress: [...reviewed(vestibulaire), ...reviewed(douleur)],
      days: {},
    },
    days: {},
  },
};

async function signInAsHer(page: Page) {
  await page.addInitScript((seed) => {
    sessionStorage.setItem('ps.skipSplash', '1');
    if (!localStorage.getItem('ps.fake.cloud')) localStorage.setItem('ps.fake.cloud', seed);
  }, JSON.stringify(cloud));
  await page.goto('./');
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
  await expect(page.getByText(/(Bonjour|Bonsoir) Ilhem/)).toBeVisible();
}

const plain = (s: string) => s.replace(/\*+/g, '').replace(/\s+/g, ' ').trim();

test('her progress, XP, streak and boss stars survive the new parts', async ({ page }) => {
  await signInAsHer(page);
  await expect(page.getByText('2480 /', { exact: false })).toBeVisible();
  await expect(page.getByLabel('Série de 12 jours')).toBeVisible();

  await page.goto('./#/decks/m/neuro');
  const semio = page.getByRole('region', { name: /Sémiologie/ });
  const vest = semio.getByRole('link', { name: /Syndrome vestibulaire/ });
  const n = deckItems(vestibulaire).length;
  await expect(vest).toContainText(`${n}/${n} vues`);
  await expect(vest.getByRole('img', { name: '3 étoiles sur 3' })).toBeVisible();
  const physio = page.getByRole('region', { name: /Physiopathologie/ });
  const m = deckItems(douleur).length;
  await expect(physio.getByRole('link', { name: /La douleur/ })).toContainText(`${m}/${m} vues`);
  // the new imaging courses start fresh
  const radio = page.getByRole('region', { name: /Radiologie/ });
  await expect(radio.getByRole('link')).toHaveCount(2);
  await expect(radio.getByRole('link', { name: /Imagerie ostéo-articulaire/ })).toContainText('0/');
  await expect(radio.getByRole('link', { name: /Imagerie du système nerveux/ })).toContainText(
    '0/',
  );
});

test('a new course has its sections and its boss', async ({ page }) => {
  await signInAsHer(page);
  await page.goto('./#/decks/neuro.douleur');
  await expect(page.getByRole('heading', { level: 1, name: 'Cours 1 · La douleur' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Neurologique · Physiopathologie', exact: true }),
  ).toBeVisible();
  for (const s of douleur.sections) await expect(page.getByText(s.title).first()).toBeVisible();

  await expect(page.getByRole('heading', { name: 'Le boss t’attend !' })).toBeVisible();
  await page.getByRole('link', { name: /Affronter le boss/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'C’est parti !' }).click();

  // a question of this course; the right answer hurts the boss
  const qcm = douleur.cards.filter((c): c is QcmCard => c.type === 'qcm');
  const labels = page.locator('label[data-state]');
  await expect(labels.first()).toBeVisible();
  const shown = (await labels.allTextContents()).map((t) => plain(t.replace(/^[A-H]/, '')));
  const card = qcm.find(
    (c) => c.options.length === shown.length && c.options.every((o) => shown.includes(plain(o))),
  );
  expect(card, `not a question of La douleur: ${shown.join(' | ')}`).toBeTruthy();
  const good = new Set(card!.answers.map((i) => plain(card!.options[i]!)));
  for (const [pos, text] of shown.entries()) if (good.has(text)) await labels.nth(pos).click();

  const hp = page.getByRole('progressbar', { name: /Vie de/ });
  const before = Number(await hp.getAttribute('aria-valuenow'));
  await page.getByRole('button', { name: /Attaquer/ }).click();
  await expect
    .poll(async () => Number(await hp.getAttribute('aria-valuenow')))
    .toBeLessThan(before);
});
