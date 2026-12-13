import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { deckItems } from '../../src/content/items';
import type { DeckFile, QcmCard } from '../../src/content/types';
import { addDaysKey, studyDayKey } from '../../src/lib/date';

/*
 * A student who already studied before the update: Cours 6 fully discovered,
 * 2 480 XP, a 12-day streak and two trophies. The boss appears on its own and
 * fighting it changes none of her numbers.
 */
const DECK_ID = 'neuro.vestibulaire';
const deck = JSON.parse(
  readFileSync(
    new URL('../../content/decks/neurologique/syndrome-vestibulaire.json', import.meta.url),
    'utf8',
  ),
) as DeckFile;
const items = deckItems(deck);
const qcm = deck.cards.filter((c): c is QcmCard => c.type === 'qcm');

const today = studyDayKey();
const profile = {
  key: 'me',
  xp: 2480,
  level: 4,
  streak: 12,
  bestStreak: 15,
  lastStudyDay: addDaysKey(today, -1),
  freezeTokens: 1,
  achievements: {
    'first-review': '2026-10-01T10:00:00.000Z',
    'streak-7': '2026-11-02T09:00:00.000Z',
  },
  totalReviews: 912,
  bonusDay: addDaysKey(today, -1),
  name: 'Ilhem',
  nameAt: 1,
};
const settings = {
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
};
const due = new Date(Date.now() + 20 * 86_400_000).toISOString();
const progress = items.map((i) => ({
  itemId: i.itemId,
  deckId: DECK_ID,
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
const cloudFor = (theme: string) => ({
  'google-ilhem': {
    main: {
      v: 1,
      updatedAt: Date.now(),
      profile,
      settings: { ...settings, theme },
      progress,
      days: {},
    },
    days: {},
  },
});

async function signInAsHer(page: Page, theme = 'nuit-rubis') {
  await page.addInitScript(
    (seed) => {
      sessionStorage.setItem('ps.skipSplash', '1');
      // seed the (fake) cloud once; later page loads keep what the app wrote
      if (!localStorage.getItem('ps.fake.cloud')) localStorage.setItem('ps.fake.cloud', seed);
    },
    JSON.stringify(cloudFor(theme)),
  );
  await page.goto('./');
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
  await expect(page.getByText(/(Bonjour|Bonsoir) Ilhem/)).toBeVisible();
}

const plain = (s: string) => s.replace(/\*+/g, '').replace(/\s+/g, ' ').trim();

/** Tick the right (or a wrong) answer of the question on screen, then attack. */
async function answer(page: Page, right: boolean) {
  const labels = page.locator('label[data-state]');
  await expect(labels.first()).toBeVisible();
  const shown = (await labels.allTextContents()).map((t) => plain(t.replace(/^[A-H]/, '')));
  const card = qcm.find(
    (c) => c.options.length === shown.length && c.options.every((o) => shown.includes(plain(o))),
  );
  expect(card, `question not found for options ${shown.join(' | ')}`).toBeTruthy();
  const good = new Set(card!.answers.map((i) => plain(card!.options[i]!)));
  const picks = shown
    .map((text, pos) => ({ text, pos }))
    .filter((o) => (right ? good.has(o.text) : !good.has(o.text)))
    .slice(0, right ? undefined : 1);
  expect(picks.length).toBeGreaterThan(0);
  for (const p of picks) await labels.nth(p.pos).click();
  await page.getByRole('button', { name: /Attaquer/ }).click();
}

async function next(page: Page) {
  const btn = page.getByRole('button', { name: /Question suivante|Voir le résultat/ });
  await expect(btn).toHaveAttribute('aria-disabled', 'false');
  await btn.click();
}

async function expectHerNumbersUnchanged(page: Page) {
  await page.goto('./#/');
  await expect(page.getByText('2480 /', { exact: false })).toBeVisible();
  await expect(page.getByLabel('Série de 12 jours')).toBeVisible();
}

test('her progress unlocks the boss; beating it gives a trophy and keeps XP and streak', async ({
  page,
}) => {
  await signInAsHer(page);
  await expectHerNumbersUnchanged(page);

  // Home: Dr. Paw's mood, and the boss teaser
  await expect(page.getByRole('img', { name: /Humeur de Dr\. Paw : \d sur 5/ })).toBeVisible();
  await page.getByRole('button', { name: 'Caresser Dr. Paw' }).click();
  await expect(page.getByText(/Mrrrp|Encore !|Prrrr|T’es au top/)).toBeVisible();
  const teaser = page.getByRole('link', { name: /Un boss t’attend/ });
  await expect(teaser).toContainText('Syndrome vestibulaire');

  // the course page shows it, freshly unlocked
  await page.goto(`./#/decks/${DECK_ID}`);
  await expect(page.getByText('Nouveau boss débloqué !')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Le boss t’attend !' })).toBeVisible();
  await page.getByRole('link', { name: /Affronter le boss/ }).click();

  // the intro, then 6 right answers in a row (two of them critical)
  const intro = page.getByRole('dialog');
  await expect(intro.getByText('Un boss apparaît !')).toBeVisible();
  await expect(intro.getByText(/Ni ton XP ni tes révisions ne changent/)).toBeVisible();
  await intro.getByRole('button', { name: 'C’est parti !' }).click();
  await expect(intro).toBeHidden();
  const hp = page.getByRole('progressbar', { name: /Vie de/ });
  await expect(hp).toHaveAttribute('aria-valuenow', '7');
  for (let turn = 1; turn <= 6; turn++) {
    await answer(page, true);
    if (turn === 3) await expect(page.getByText(/Coup critique/).first()).toBeVisible();
    await next(page);
  }

  await expect(page.getByRole('heading', { name: 'Victoire, Ilhem !' })).toBeVisible();
  await expect(page.getByRole('img', { name: '3 étoiles sur 3' })).toBeVisible();
  await expect(page.getByText('Trophée du cours gagné 🏆')).toBeVisible();
  await expect(page.getByText(/Premier boss vaincu/)).toBeVisible();
  await expect(page.getByText('6 bonnes réponses sur 6')).toBeVisible();

  await page.getByRole('button', { name: 'Retour au cours' }).click();
  await expect(page.getByRole('heading', { name: /vaincu/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Revanche/ })).toBeVisible();

  // the Decks list shows the result
  await page.goto('./#/decks/m/neuro');
  await expect(page.getByRole('img', { name: '3 étoiles sur 3' })).toBeVisible();

  // nothing else moved: same XP, same streak, the teaser is gone, the trophies are there
  await expectHerNumbersUnchanged(page);
  await expect(page.getByRole('link', { name: /Un boss t’attend/ })).toHaveCount(0);
  await page.goto('./#/stats');
  await expect(page.getByText('Premier boss vaincu')).toBeVisible();
  await expect(page.getByText('Boss sans égratignure')).toBeVisible();
});

test('three mistakes: the boss wins, and the questions to review are shown', async ({ page }) => {
  await signInAsHer(page);
  await page.goto(`./#/boss/${DECK_ID}`);
  await page.getByRole('dialog').getByRole('button', { name: 'C’est parti !' }).click();
  for (let turn = 1; turn <= 3; turn++) {
    await answer(page, false);
    await expect(
      page.getByRole('img', { name: `Cœurs de Dr. Paw : ${3 - turn} sur 3` }),
    ).toBeVisible();
    await next(page);
  }
  await expect(page.getByRole('heading', { name: /Le boss gagne/ })).toBeVisible();
  await expect(page.getByText('Questions à revoir (3)')).toBeVisible();
  await expect(page.getByText('Réponse :').first()).toBeVisible();
  // a revenge is one tap away
  await page.getByRole('button', { name: 'Revanche' }).click();
  await expect(page.getByRole('dialog').getByText('Un boss apparaît !')).toBeVisible();
  await expectHerNumbersUnchanged(page);
});

test('a course not fully discovered keeps its boss hidden', async ({ page }) => {
  await signInAsHer(page);
  await page.goto('./#/decks/neuro.examen');
  await expect(page.getByRole('heading', { name: 'Le boss se cache encore…' })).toBeVisible();
  await expect(page.getByText('0/106 cartes découvertes')).toBeVisible();
  await page.goto('./#/boss/neuro.examen');
  await expect(page.getByRole('heading', { name: 'Le boss se cache encore…' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Étudier le cours' })).toBeVisible();
});

for (const theme of ['nuit-rubis', 'douceur-pastel']) {
  test(`the boss screens have no serious accessibility issues — ${theme}`, async ({ page }) => {
    await signInAsHer(page, theme);
    const problems: string[] = [];
    const scan = async (step: string) => {
      await page.waitForTimeout(1600); // let the entrance animations finish
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      for (const v of violations.filter((x) => x.impact === 'serious' || x.impact === 'critical'))
        problems.push(`${step} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
    };
    await scan('home');
    await page.goto(`./#/decks/${DECK_ID}`);
    await scan('course');
    await page.goto(`./#/boss/${DECK_ID}`);
    await scan('intro');
    await page.getByRole('dialog').getByRole('button', { name: 'C’est parti !' }).click();
    await answer(page, true);
    await scan('fight');
    await next(page);
    for (let turn = 2; turn <= 6; turn++) {
      await answer(page, true);
      await next(page);
    }
    await expect(page.getByRole('heading', { name: 'Victoire, Ilhem !' })).toBeVisible();
    await scan('result');
    await page.getByRole('button', { name: 'Retour au cours' }).click();
    await scan('course beaten');
    expect(problems, problems.join('\n')).toEqual([]);
  });
}
