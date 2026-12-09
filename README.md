# PawStudy 🐾

Flashcards de médecine façon Anki, avec répétition espacée **FSRS** et **Dr. Paw**, le chat docteur.
Mobile d'abord, hors ligne, sans compte : toute la progression reste sur l'appareil.

**Site :** https://migueraoui.github.io/PawStudy/
**Made by Dr. Ilhem & Dev. Ilyes**

## Stack

Vite · React 19 · TypeScript (strict) · ts-fsrs · Dexie (IndexedDB) · motion · vite-plugin-pwa ·
React Router (HashRouter) · CSS Modules + CSS variables · Vitest · Playwright.

Design and decisions: [`docs/CONCEPTION.md`](docs/CONCEPTION.md).

## Getting started

Requires Node 22 (see `.nvmrc`).

```bash
npm install
npm run dev          # http://localhost:5173/PawStudy/
```

| Script            | What it does                                      |
| ----------------- | ------------------------------------------------- |
| `npm run dev`     | dev server with hot reload                        |
| `npm run build`   | type-check + production build into `dist/`        |
| `npm run preview` | serve the production build (PWA/offline testable) |
| `npm test`        | unit & component tests (Vitest)                   |
| `npm run lint`    | ESLint                                            |
| `npm run format`  | Prettier (write)                                  |
| `npm run icons`   | regenerate favicon + PWA icons in `public/`       |

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`: lint → format check → tests → build →
deploy to GitHub Pages. Pull requests into `main` run the same checks without deploying.

One-time setup on GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

The app is served from `/PawStudy/` (`base` in `vite.config.ts`) and uses hash URLs
(`/#/review`) so deep links work on Pages.

## Project layout

```
content/        course sources, decks (JSON), questions reference
docs/           conception, sketches
public/         icons, favicon
scripts/        build helpers (icons, content validation)
src/app/        routes, providers
src/features/   one folder per screen
src/db/         Dexie schema + repositories
src/theme/      tokens, themes, fonts
src/i18n/       UI strings (French)
src/ui/         shared components
tests/          unit + end-to-end tests
```

## Adding a deck

Coming in Phase 4: decks will be plain JSON files in `content/decks/`, documented in
`content/README.md`. No code changes needed.

## Privacy

No backend, no analytics, no account. Progress is stored in the browser's IndexedDB and can be
exported as a JSON backup from Réglages.

## Licences

Fonts: Nunito and Inter, SIL Open Font License 1.1 (`src/assets/fonts/`).
