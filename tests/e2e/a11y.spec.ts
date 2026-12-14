import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { onboard, waitForIntro } from './helpers';

const SCREENS = [
  '',
  '#/decks',
  '#/decks/m/neuro',
  '#/decks/neuro.examen',
  '#/decks/neuro.examen/browse',
  '#/decks/neuro.imagerie-osteo',
  '#/decks/neuro.douleur/browse',
  '#/boss/neuro.examen',
  '#/stats',
  '#/settings',
  '#/lab',
];

for (const theme of ['Nuit Rubis', 'Douceur Pastel'] as const) {
  test(`no serious accessibility issues — ${theme}`, async ({ page }) => {
    await onboard(page, theme);
    const problems: string[] = [];
    for (const hash of [...SCREENS, '#/study', '#/study/neuro', '#/review?deck=neuro.examen']) {
      await page.goto(`./${hash}`);
      if (hash.startsWith('#/review')) await waitForIntro(page);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(400);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      for (const v of violations.filter((x) => x.impact === 'serious' || x.impact === 'critical'))
        problems.push(
          `${hash || '#/'} ${v.id}: ${v.nodes
            .map((n) => n.target.join(' '))
            .slice(0, 3)
            .join(' | ')}`,
        );
    }
    expect(problems, problems.join('\n')).toEqual([]);
  });
}
