# PawStudy: Conception (Phase 0)

> Status: **draft for review**. No app code is written until this document is approved.
> Source course: `content/sources/neurologique.pdf` (_Sémiologie médicale – L'examen neurologique_, Faculté de Médecine SBA, 6 pages, 2 pages of text + 4 pages of figures).
> Questions file: **not provided yet** (`content/questions/` is empty). See [§13 Open questions](#13-open-questions--decisions-needed).

---

## Contents

1. [Personas](#1-personas)
2. [Stack decisions & deviations](#2-stack-decisions--deviations)
3. [Sitemap & navigation](#3-sitemap--navigation)
4. [User flows](#4-user-flows)
5. [Wireframes (low-fi)](#5-wireframes-low-fi)
6. [Design tokens & contrast table](#6-design-tokens--contrast-table)
7. [Logo](#7-logo)
8. [Mascot: Dr. Paw state sheet](#8-mascot-dr-paw-state-sheet)
9. [Animation storyboards](#9-animation-storyboards)
10. [Data model](#10-data-model)
11. [FSRS integration plan](#11-fsrs-integration-plan)
12. [Gamification rules](#12-gamification-rules)
13. [Open questions & decisions needed](#13-open-questions--decisions-needed)
14. [Content analysis of the course](#14-content-analysis-of-the-course)
15. [Folder structure](#15-folder-structure)
16. [Performance & accessibility budget](#16-performance--accessibility-budget)
17. [Risks & mitigations](#17-risks--mitigations)
18. [Phase plan & definition of done](#18-phase-plan--definition-of-done)

---

## 1. Personas

### Primary: Amina, 3rd-year medical student, SBA

- **Context:** studies _sémiologie_ on her phone (mid-range Android, ~4 GB RAM, Chrome) on the bus, between ward rounds and late at night. Mobile data is intermittent and metered, and campus Wi-Fi is unreliable.
- **Goals:** remember the course content for the exam (QCM + short answers), in less time, without re-reading the whole PDF.
- **Frustrations:** Anki is powerful but ugly and hard to set up on a phone. She has to make cards herself, and there are no ready decks that match _her_ faculty's course.
- **Needs from PawStudy:** cards that match the course **exactly** (wording, values), sessions of 5–15 min, works in airplane mode, one-thumb use, dark mode at night.

### Secondary: Yacine, 2nd-year student, exam crammer

- Opens the app 3 days before the exam and wants to go through _everything_ fast.
- Needs **Cram / révision libre** and **study by section**, without breaking his FSRS schedule.
- Fast learner: **every animation must be skippable** and input never blocked.

### Tertiary: Dr. Ilhem, content author

- Writes and checks cards, and later adds new modules (Cardiologie, Pneumologie…).
- Needs to add a deck **by adding a JSON file**, with no code changes, and stable IDs so students never lose progress when a card is fixed.

### Design implications

| Insight                       | Decision                                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Studies one-handed in transit | Ratings and primary actions in the bottom third. Swipes have button alternatives.                             |
| Often offline, metered data   | PWA precaches everything (< 1.5 MB total). No remote fonts, no analytics.                                     |
| Night study                   | Dark theme _Nuit Rubis_ is first-class, not an afterthought.                                                  |
| Exam stress                   | Mascot never mocks. There is no countdown pressure and a lost streak gets an encouraging message.             |
| Course fidelity is everything | Every card links back to its `section` and a `source` page reference. Uncertain cards are flagged for review. |

---

## 2. Stack decisions & deviations

The brief's stack is kept. Three small updates, with reasons:

| Brief                | Proposal                                              | Why                                                                                                                                                       |
| -------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React 18             | **React 19** (current stable, 19.x)                   | 18 no longer gets feature work. 19 is a drop-in for our needs and every library below supports it. If you prefer 18, nothing in the design depends on 19. |
| Framer Motion        | **`motion`** package (v15, `motion/react`)            | This is Framer Motion's current name. Same API. We use `LazyMotion` + `m.*` to keep it to roughly 20 KB gzip.                                             |
| Router (unspecified) | **React Router 8, `HashRouter`**                      | Deep links like `/#/review` work on GitHub Pages with no 404 trick.                                                                                       |
| Styling              | **CSS Modules + CSS custom properties** (no Tailwind) | Two themes are just two blocks of variables. Zero runtime and smallest CSS.                                                                               |
| ts-fsrs              | **ts-fsrs 5.4**                                       | Official implementation, with built-in learning/relearning steps, `rollback` (undo) and preview of all 4 intervals. (6.x requires Node 24.)               |

Other pieces as specified: Vite, TypeScript strict, Dexie 4, vite-plugin-pwa, Vitest + Testing Library, Playwright, GitHub Actions → Pages (`base: '/PawStudy/'`). Fonts are self-hosted via `@fontsource-variable/nunito` and `@fontsource-variable/inter` (latin + latin-ext subsets only).

---

## 3. Sitemap & navigation

```
Splash (every launch)
 └─ first launch only ─► Theme picker ─► Onboarding (3 steps, skippable)
                                                │
 ┌──────────────────────────────────────────────┘
 ▼
Tab bar:  Accueil │ Réviser │ Decks │ Stats │ Réglages
          │         │         │       │       ├─ Thème (live preview)
          │         │         │       │       ├─ Étude: limites/jour, rétention, animations
          │         │         │       │       ├─ Sons · Vibrations · Réduire les animations
          │         │         │       │       ├─ Sauvegarde: exporter / importer JSON
          │         │         │       │       ├─ Réinitialiser (confirmation)
          │         │         │       │       └─ À propos (crédits, version)
          │         │         │       └─ Stats (lazy): 30 j, rétention, prévision 14 j, états, calendrier
          │         │         └─ Modules ─► Neurologique ─► Deck ─► Sections
          │         │                         │                     ├─ Parcourir (recherche)
          │         │                         │                     ├─ Étudier cette section
          │         │                         │                     └─ Révision libre (cram)
          │         │                         └─ « Bientôt » : Cardiologie, Pneumologie… (grisés)
          │         └─ Review session ─► Card info sheet ─► Session summary ─► (Level-up overlay)
          └─ Home: due counts, « Réviser maintenant », XP/level, streak
```

Routes (hash): `#/`, `#/review`, `#/review?deck=…&section=…&mode=cram`, `#/decks`, `#/decks/:module/:deck`, `#/decks/:module/:deck/browse`, `#/stats`, `#/settings`, `#/welcome` (theme picker + onboarding).

---

## 4. User flows

### 4.1 First launch

```
Open URL ─► Splash (≈2.8 s, tap to skip) ─► « Choisis ton ambiance »
   ─► tap a theme card (whole UI previews it, 400 ms cross-fade)
   ─► [Commencer] ─► Onboarding 1/3 « Une carte » ─► 2/3 « 4 réponses / 4 swipes » ─► 3/3 « Niveaux »
   ─► Home (cat waves, « 20 nouvelles cartes t'attendent »)
   ─► browser offers « Installer » (we show our own discreet banner after the 1st session, not before)
```

Saves `hasSeenWelcome`, `theme` to Dexie and mirrors them to `localStorage` for first paint.

### 4.2 Daily review (core loop)

```
Home ─► [Réviser maintenant]
  loop:
    Front (cat: thinking, play loop after 1.5 s)
      ─► tap card / [Afficher la réponse] / Space ─► flip ─► Back (cat: reveal)
      ─► rate: button 1-4 / swipe ←↓→↑ / key 1-4
         ─► write to DB (async, non-blocking) ─► cat reaction ─► cats carry next card in (≤700 ms, tap skips)
    [Annuler] toast available for 5 s (or Z) ─► restores previous card & state
  queue empty ─► Session summary (cards, accuracy, time, XP, streak) ─► (Level-up overlay) ─► Home (cat sleeping if nothing left today)
```

QCM variant: select options ─► [Valider] ─► green/red highlighting + explanation ─► rating row with _Bien_ pre-selected if all correct, otherwise _Encore_. The user can change it, then confirms.

### 4.3 Exam cram

```
Decks ─► Neurologique ─► section « Réflexes » ─► [Révision libre]
  ─► same review UI, header badge « Révision libre : ne modifie pas ton planning »
  ─► ratings are shown but only logged as `cram` (no FSRS update), XP ×0.2
```

### 4.4 Adding a deck (author, no code)

```
1. Create content/decks/<module>/<deck>.json following the schema (§10.1)
2. Add the module to content/decks/index.json (name, icon, colour, order)
3. npm run validate:content   ─► schema check, duplicate IDs, cloze syntax, image paths
4. git push ─► Actions builds & deploys ─► students get the new deck on next open (SW update toast)
```

Existing cards keep their progress because progress is keyed by `card.id`. Deleted cards are hidden, not wiped, so a re-added ID gets its history back.

### 4.5 Backup / new phone

Réglages ─► Exporter (downloads `pawstudy-backup-YYYY-MM-DD.json`) ─► new phone ─► Importer ─► preview (« 412 révisions, niveau Interne ») ─► confirm (replace).

---

## 5. Wireframes (low-fi)

All at 360 × 640. `▓` = primary button, `░` = secondary, `( )` = mascot zone.

### 5.1 Splash

```
┌────────────────────────────┐
│                            │
│   🐾    🐾    🐾    🐾      │  ← paws walk L→R, staggered 120 ms
│                     ╲      │
│              [LOGO]        │  ← last paw morphs into logo
│            P a w S t u d y │  ← letters fade/write in
│                            │
│   « Petit pas, grande      │  ← rotating line
│        mémoire. »          │
│                            │
│          ( Dr.Paw )        │  ← peeks up from bottom, winks
│   ▬▬▬▬▬▬▬▬▬▬░░░░░░         │  ← real loading progress
│ Made by Dr. Ilhem & Dev. Ilyes │
└────────────────────────────┘
```

### 5.2 Theme picker

```
┌────────────────────────────┐
│   Choisis ton ambiance     │
│                            │
│ ┌──────────┐ ┌──────────┐  │  (stacked vertically < 360 px)
│ │ Nuit     │ │ Douceur  │  │
│ │ Rubis    │ │ Pastel   │  │
│ │ ┌──────┐ │ │ ┌──────┐ │  │  mini flashcard in that theme
│ │ │ carte│ │ │ │ carte│ │  │
│ │ └──────┘ │ │ └──────┘ │  │
│ │  (cat)   │ │  (cat)   │  │
│ │    ◉     │ │    ○     │  │  radio semantics
│ └──────────┘ └──────────┘  │
│ ☐ Suivre le système        │
│                            │
│ ▓▓▓▓▓▓ Commencer 🐾 ▓▓▓▓▓▓ │  ← thumb zone
└────────────────────────────┘
```

### 5.3 Home (Accueil)

```
┌────────────────────────────┐
│ Bonsoir 👋        🔥 4 j    │
│ ( Dr. Paw · niveau Interne)│
│ ▬▬▬▬▬▬▬▬░░░░ 820/1200 XP   │
│                            │
│ ┌────────────────────────┐ │
│ │ Aujourd'hui            │ │
│ │  12 nouv · 3 appr · 18 rév │
│ │  ≈ 9 min               │ │
│ └────────────────────────┘ │
│ Cette semaine 🐾🐾🐾🐾·· · │  ← paw calendar
│                            │
│ ▓▓▓ Réviser maintenant ▓▓▓ │
├────────────────────────────┤
│ 🏠  📖  🗂  📊  ⚙           │  tab bar
└────────────────────────────┘
```

### 5.4 Review: front

```
┌────────────────────────────┐
│ ✕   Marche     12 ▸ 3 ▸ 18 │  ← close, section chip, remaining counts
│ ( Dr.Paw thinking ~~ yarn )│  ← mascot zone, fixed 120 px high
│ ┌────────────────────────┐ │
│ │                        │ │
│ │ Quel type de démarche  │ │
│ │ observe-t-on dans une  │ │
│ │ atteinte cérébelleuse ?│ │
│ │                        │ │
│ └────────────────────────┘ │
│                            │
│ ▓▓▓ Afficher la réponse ▓▓▓│
└────────────────────────────┘
```

### 5.5 Review: back + rating

```
┌────────────────────────────┐
│ ✕   Marche     ⓘ   ↶       │  ← info sheet, undo
│ ( Dr.Paw ears up )         │
│ ┌────────────────────────┐ │
│ │ Quel type de démarche…?│ │
│ │ ────────────────────── │ │
│ │ **Démarche ébrieuse.** │ │
│ │ extra: atteinte        │ │
│ │ cérébelleuse           │ │
│ └────────────────────────┘ │
│ ← Encore   ↓ Difficile     │  swipe legend (fades after 3 sessions)
│ ┌─────┬─────┬─────┬─────┐  │
│ │Encore│Diff.│Bien │Facile│ │
│ │1 min│6 min│ 1 j │ 4 j │  │  ≥ 48 px high each
│ └─────┴─────┴─────┴─────┘  │
└────────────────────────────┘
While dragging: card tilts ±12°, a coloured label « BIEN 🐾 » fades in at the edge.
```

### 5.6 QCM

```
│ L'hypertonie élastique (spastique) oriente vers :
│ ☐ A. Syndrome parkinsonien
│ ☐ B. Syndrome pyramidal
│ ☐ C. Syndrome cérébelleux
│ ▓▓▓▓▓▓▓▓ Valider ▓▓▓▓▓▓▓▓
after: A ✗ (red outline), B ✓ (green fill), explanation box, then rating row (pre-selected).
```

### 5.7 Session summary

```
│      ( Dr.Paw dancing )
│   Séance terminée !
│   31 cartes · 84 % · 11 min
│   +276 XP   🔥 5 jours
│   ▬▬▬▬▬▬▬▬▬▬▬░ niveau suivant
│ ▓▓▓▓ Retour à l'accueil ▓▓▓▓
│ ░░ Continuer en révision libre ░░
```

### 5.8 Decks

```
│ Modules
│ ┌──────────────────────┐
│ │ 🧠 Neurologique   62%│  progress ring
│ └──────────────────────┘
│ ┌──────────────────────┐ (greyed, not tappable, aria-disabled)
│ │ ❤ Cardiologie  Bientôt│
│ └──────────────────────┘
│ ─ Neurologique ▸ L'examen neurologique ─
│ ◔ Introduction   ◑ Marche   ◕ Station debout …
│ each row: [Étudier] [Libre] [Parcourir]
```

### 5.9 Stats

```
│ Révisions (30 j)  ▁▂▅▃▇▆▂…   (bar chart)
│ Rétention réelle  89 % (cible 90 %)
│ Prévision 14 j    ▂▃▅▂▁▁▃…
│ États: Nouv 40 · Appr 6 · Rév 30 · Réappr 4 (stacked bar)
│ Calendrier: heat-map of paw prints
```

### 5.10 Settings

```
│ Apparence: Thème [Nuit Rubis ▾]  Suivre le système ☐
│ Étude: Nouvelles/jour [20]  Révisions max/jour [200]  Rétention [0.90]
│ Animations entre les cartes: (•) complètes ( ) courtes ( ) désactivées
│ Réduire les animations ☐   Mascotte animée ☑
│ Sons ☐   Vibrations ☑
│ Sauvegarde: [Exporter] [Importer]
│ Zone sensible: [Réinitialiser la progression]
│ À propos: PawStudy v1.0 · Made by Dr. Ilhem & Dev. Ilyes
```

---

## 6. Design tokens & contrast table

### 6.1 Changes from the brief (and why)

Contrast was computed with the WCAG 2.x relative-luminance formula. Most brief colours pass. These do **not** pass in every role, so the role is split:

| Brief colour                   | Problem                                                                                      | Fix                                                                                                                                                                                                                           |
| ------------------------------ | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nuit Rubis `--primary #B3232B` | 2.88:1 on `--bg`, which fails 3:1 for icons/outlines and 4.5:1 for text                      | Keep `#B3232B` as a **fill** (white text on it = 6.58 ✅). Add `--primary-fg #E0525B` for red **text/icons** on dark (4.99 on bg, 4.50 on surface ✅).                                                                        |
| Nuit Rubis `--border #3F3E3E`  | 1.60:1 is fine for decorative dividers but not for input/control outlines (1.4.11 needs 3:1) | Keep for dividers. Add `--border-strong #6B6868` (3.10 ✅) for inputs, checkboxes, focus-adjacent outlines.                                                                                                                   |
| Pastel `--primary #D9849A`     | 2.72:1 on white                                                                              | Decorative only (paws, illustration, soft fills). **Buttons/links use `--primary-strong #A84F68`** (white text on it 5.27 ✅, as text on bg 4.99 ✅). Brief's `#B85E76` is 4.29, just under 4.5, so it's lifted to `#A84F68`. |
| Pastel `--accent #F3DC86`      | 1.29:1 against cream, not visible as a UI boundary                                           | Used as a **fill behind cocoa text** (8.41 ✅) and for the XP bar fill, which always has a numeric label (so the bar is not the only cue). Outline/track uses `--accent-strong #B08A1A` (3.06 ✅).                            |
| Pastel `--border #F1D9C0`      | 1.36:1                                                                                       | Dividers only. `--border-strong #A98A6E` (3.21 ✅) for controls.                                                                                                                                                              |

### 6.2 Nuit Rubis (dark grey / red)

| Token                                      | Value                                                                                                           | Role                                                                      |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `--bg`                                     | `#121010`                                                                                                       | app background                                                            |
| `--surface`                                | `#1E1B1B`                                                                                                       | cards, sheets                                                             |
| `--surface-2`                              | `#2B2828`                                                                                                       | raised elements                                                           |
| `--border`                                 | `#3F3E3E`                                                                                                       | decorative dividers                                                       |
| `--border-strong`                          | `#6B6868`                                                                                                       | control outlines                                                          |
| `--text`                                   | `#ECEAEA`                                                                                                       | main text                                                                 |
| `--text-muted`                             | `#A3A1A1`                                                                                                       | secondary text                                                            |
| `--silver`                                 | `#C7C7C7`                                                                                                       | highlights, stethoscope, shine                                            |
| `--primary`                                | `#B3232B`                                                                                                       | button fills                                                              |
| `--on-primary`                             | `#FFFFFF`                                                                                                       | text on primary                                                           |
| `--primary-fg`                             | `#E0525B`                                                                                                       | red text/icons on dark                                                    |
| `--primary-deep`                           | `#3D0202`                                                                                                       | gradients, pressed                                                        |
| `--accent-wine`                            | `#5C0A0E`                                                                                                       | chip backgrounds                                                          |
| `--again` / `--hard` / `--good` / `--easy` | `#F06469` / `#E8A23A` / `#4CB782` / `#4FA8D8`                                                                   | rating colours (used as fills with `#121010` text, or as text on surface) |
| Signature bg                               | slow marbled gradient (grey ↔ `#3D0202`), 40 s loop, opacity ≤ 0.35, **paused** in review & with reduced motion |

### 6.3 Douceur Pastel (light pink / yellow)

| Token                                      | Value                                                               | Role                                                     |
| ------------------------------------------ | ------------------------------------------------------------------- | -------------------------------------------------------- |
| `--bg`                                     | `#FFF8EC`                                                           | warm cream                                               |
| `--surface`                                | `#FFFFFF`                                                           | cards                                                    |
| `--surface-2`                              | `#FDEFF2`                                                           | tinted                                                   |
| `--border`                                 | `#F1D9C0`                                                           | decorative dividers                                      |
| `--border-strong`                          | `#A98A6E`                                                           | control outlines                                         |
| `--text`                                   | `#4A3433`                                                           | cocoa text                                               |
| `--text-muted`                             | `#80655F`                                                           | secondary                                                |
| `--primary`                                | `#D9849A`                                                           | decorative pink (paws, illustration)                     |
| `--primary-strong`                         | `#A84F68`                                                           | buttons, links, pink text                                |
| `--on-primary`                             | `#FFFFFF`                                                           | text on primary-strong                                   |
| `--primary-soft`                           | `#F2B8C6`                                                           | pink fills (cocoa text on it)                            |
| `--accent`                                 | `#F3DC86`                                                           | butter yellow fills, XP bar                              |
| `--accent-strong`                          | `#B08A1A`                                                           | yellow outlines/tracks                                   |
| `--accent-soft`                            | `#FBEFC4`                                                           | yellow fills                                             |
| `--skin`                                   | `#F2D9B8`                                                           | warm neutral                                             |
| `--again` / `--hard` / `--good` / `--easy` | `#C2413F` / `#A3610A` / `#2E7D52` / `#1F6F8B`                       | rating colours (white text on them, or as text on white) |
| Signature bg                               | 45° stripes `--primary-soft` / `--accent-soft`, 24 px, opacity 0.12 |

The Douceur Pastel palette was sampled from the reference image **only for its colours**. The character in that image is someone else's design and is not referenced or imitated anywhere in PawStudy.

> **Implementation note (Phase 1):** in code, `--primary` always means _the button fill_ in both
> themes (Douceur Pastel: `#A84F68`, i.e. `--primary-strong` above), so components never branch on
> the theme. The decorative pink `#D9849A` is `--primary-decor`. Logo colours are `--logo-pad` /
> `--logo-tube` (Douceur Pastel uses `--accent-strong` for the stethoscope so it stays visible on cream).

### 6.4 Contrast table (computed)

| Pair                                                 | Ratio                     | Requirement | Result                           |
| ---------------------------------------------------- | ------------------------- | ----------- | -------------------------------- |
| **Nuit Rubis** text / bg                             | 15.83                     | 4.5         | ✅                               |
| text / surface                                       | 14.27                     | 4.5         | ✅                               |
| text / surface-2                                     | 12.20                     | 4.5         | ✅                               |
| text-muted / bg                                      | 7.38                      | 4.5         | ✅                               |
| text-muted / surface                                 | 6.65                      | 4.5         | ✅                               |
| text-muted / surface-2                               | 5.69                      | 4.5         | ✅                               |
| white / primary `#B3232B`                            | 6.58                      | 4.5         | ✅                               |
| primary-fg `#E0525B` / bg                            | 4.99                      | 4.5         | ✅                               |
| primary-fg / surface                                 | 4.50                      | 4.5         | ✅ (at limit: used ≥ 17 px only) |
| text / accent-wine                                   | 11.65                     | 4.5         | ✅                               |
| silver / surface                                     | 10.12                     | 3           | ✅                               |
| border-strong / surface                              | 3.10                      | 3           | ✅                               |
| again `#F06469` / surface                            | 5.48                      | 4.5         | ✅                               |
| hard `#E8A23A` / surface                             | 7.87                      | 4.5         | ✅                               |
| good `#4CB782` / surface                             | 6.84                      | 4.5         | ✅                               |
| easy `#4FA8D8` / surface                             | 6.45                      | 4.5         | ✅                               |
| bg-text on again / hard / good / easy fills          | 6.08 / 8.72 / 7.59 / 7.16 | 4.5         | ✅                               |
| **Douceur Pastel** text / bg                         | 10.87                     | 4.5         | ✅                               |
| text / surface                                       | 11.47                     | 4.5         | ✅                               |
| text / surface-2                                     | 10.28                     | 4.5         | ✅                               |
| text-muted / bg                                      | 5.04                      | 4.5         | ✅                               |
| text-muted / surface                                 | 5.32                      | 4.5         | ✅                               |
| text-muted / surface-2                               | 4.77                      | 4.5         | ✅                               |
| white / primary-strong `#A84F68`                     | 5.27                      | 4.5         | ✅                               |
| primary-strong / bg                                  | 4.99                      | 4.5         | ✅                               |
| primary-strong / surface-2                           | 4.72                      | 4.5         | ✅                               |
| text / primary-soft                                  | 6.80                      | 4.5         | ✅                               |
| text / accent                                        | 8.41                      | 4.5         | ✅                               |
| accent-strong / bg                                   | 3.06                      | 3           | ✅                               |
| border-strong / surface                              | 3.21                      | 3           | ✅                               |
| white / again `#C2413F`                              | 5.09                      | 4.5         | ✅                               |
| white / hard `#A3610A`                               | 4.92                      | 4.5         | ✅                               |
| white / good `#2E7D52`                               | 5.03                      | 4.5         | ✅                               |
| white / easy `#1F6F8B`                               | 5.67                      | 4.5         | ✅                               |
| _(rejected)_ brief primary `#D9849A` / white         | 2.72                      | 4.5         | ❌ → decorative only             |
| _(rejected)_ brief `#B85E76` / white                 | 4.29                      | 4.5         | ❌ → `#A84F68`                   |
| _(rejected)_ brief NR primary `#B3232B` / bg as text | 2.88                      | 4.5         | ❌ → `#E0525B`                   |

Rating buttons never rely on colour alone: each has a label, an interval and a distinct icon (↺, ~, ✓, ★).

### 6.5 Shared tokens

```css
--radius-s: 12px;
--radius-m: 20px;
--radius-l: 28px;
--space-1: 4px;
--space-2: 8px;
--space-3: 12px;
--space-4: 16px;
--space-5: 24px;
--space-6: 32px;
--space-7: 48px;
--elev-1: 0 1px 2px rgb(0 0 0 / 0.12);
--elev-2: 0 4px 12px rgb(0 0 0 / 0.16);
--elev-3: 0 12px 32px rgb(0 0 0 / 0.24);
--font-display: 'Nunito Variable', system-ui, sans-serif; /* titles, buttons, cat speech */
--font-text: 'Inter Variable', system-ui, sans-serif; /* card content */
--fs-base: 17px;
--fs-card: clamp(1.125rem, 1rem + 1.2vw, 1.5rem);
--dur-fast: 150ms;
--dur-base: 250ms;
--dur-slow: 400ms;
--ease-out: cubic-bezier(0.2, 0.8, 0.2, 1);
/* springs (motion): card = { stiffness: 380, damping: 32 }, snapBack = { stiffness: 500, damping: 30 }, bounce = { stiffness: 260, damping: 14 } */
```

Logical properties everywhere (`margin-inline-start`, `inset-inline-end`, …) so RTL Arabic works later by setting `dir="rtl"`. Swipe directions are physical and stay the same in RTL.

---

## 7. Logo

Concept sheet: [`docs/sketches/logo-concepts.svg`](sketches/logo-concepts.svg)

![Logo concepts](sketches/logo-concepts.svg)

- **Mark:** 4 toe beans + a **heart-shaped main pad**. A **stethoscope** tube wraps under the pad from the left (chest-piece circle at the top-left) and ends on the right as a short **ECG / brain-wave trace**.
- **Wordmark:** "PawStudy" in Nunito ExtraBold, tight tracking. The "a" can carry a tiny toe-bean dot in the final version.
- **Variants delivered in Phase 2:** full colour × 2 themes, single-colour `currentColor`, favicon (16 px drops the ECG tail and keeps only the paw + tube), maskable PWA icons 192/512 (mark at 60 % safe zone on `--primary`), Apple touch icon 180, `favicon.svg` + `favicon.ico`.
- **Tests:** on both theme backgrounds, white and black (shown in the sketch), and at 16/24/32 px.

---

## 8. Mascot: Dr. Paw state sheet

### 8.1 Construction

Original character, front 3/4 view, chibi proportions (head ≈ 45 % of height) so it reads at 96–120 px. A single SVG with named groups so states only animate `transform`/`opacity`:

```
<g #drpaw>
  #tail  #body(coat)  #legs  #arm-l #arm-r(paw)  #stethoscope  #badge("Dr. Paw")
  #head ─ #ear-l #ear-r #eyes(open|closed|look-up) #brows #mouth(variants) #whiskers
  #props ─ #sweat #sparkles #zzz #purr-lines #hammer #yarn
  #outfit ─ #cap #head-mirror #glasses #golden-steth   (shown by level)
</g>
```

Fur via CSS variables: Nuit Rubis = grey tabby (`#8C8A8A` / stripes `#5E5C5C`), Douceur Pastel = cream/ginger (`#F2D9B8` / stripes `#E3A86B`). Coat is always white with a light shadow.

### 8.2 States

| State      | Trigger              | Pose & motion (duration)                                                    | Reduced-motion pose         |
| ---------- | -------------------- | --------------------------------------------------------------------------- | --------------------------- |
| `idle`     | waiting              | blink every 3–6 s, tail sway ±8°, breathing scaleY 1→1.02 (loop)            | eyes open, neutral          |
| `thinking` | card front shown     | paw to chin, eyes look up, slow head tilt (0.8 s in, then loop)             | paw on chin                 |
| `reveal`   | answer shown         | ears perk (translateY −3, rotate), eyes widen (0.4 s)                       | ears up                     |
| `again`    | _Encore_             | ears flatten, soft sad eyes, then "c'est pas grave" paw-pat gesture (1.2 s) | gentle smile, paw raised    |
| `hard`     | _Difficile_          | sweat drop slides down, nervous smile (0.9 s)                               | sweat drop static           |
| `good`     | _Bien_               | two nods, purr lines pulse (0.8 s)                                          | smile                       |
| `easy`     | _Facile_             | jump (translateY −18 with squash/stretch), 5 sparkles (1.0 s)               | big smile + sparkles static |
| `streak`   | 5 / 10 / 20 in a row | 2-beat dance + confetti paws (1.5 s)                                        | thumbs-up paw               |
| `levelUp`  | level gained         | throws cap up, new outfit item pops in with bounce (1.5 s)                  | new outfit shown            |
| `sleep`    | nothing due          | curled, Zzz floats, « Reviens demain ! » bubble (loop)                      | curled, static Zzz          |

All states are **interruptible**: a new state cross-fades in within 120 ms and the next card never waits for a reaction to finish.

### 8.3 Supporting cast (transitions & play loops)

- **Kittens** (3 colour variants) with an **8-frame walk cycle** and a **6-frame run cycle**: legs, tail and head-bob as SVG groups, stepped via CSS `steps()` on transform keyframes. No raster sprites.
- **Transitions** (rotated, never the same twice in a row):
  1. _Walk-push_ (after Encore/Difficile), 650 ms
  2. _Trot-carry_ (after Bien): card on back, 550 ms
  3. _Kitten-run ×3_ (after Facile): one jumps and the card lands with a bounce, 500 ms
  4. _Chase-paw_: kitten chases a paw print, card follows, 550 ms
  5. _Slide_: cat belly-slides in, card rides along, 500 ms
  6. _Carpet-roll_: card unrolls from a rolling cat, 600 ms
  7. _Steth-drag_: cat walks dragging its stethoscope, 600 ms
- **Thinking play loops** (start after 1.5 s, one random per card, mascot zone only): yarn ball, tail chase, falling leaf, floating « ? », reflex-hammer tap, nap-and-wake. After 15 s: Dr. Paw leans toward the card and tilts its head (curious, with no timer shown).

---

## 9. Animation storyboards

### 9.1 Splash: first launch (≈ 2.8 s) / later launches (≤ 1.2 s)

| t (ms)                                 | First launch                                                       | Later launch                                   |
| -------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------- |
| 0                                      | neutral bg (charcoal + soft pink radial glow)                      | theme bg already painted (from `localStorage`) |
| 0–900                                  | 5 paws step L→R (stagger 150 ms, press-in scale .6→1, fade trail)  | 2 paws, stagger 100 ms (0–300)                 |
| 900–1300                               | last paw morphs (path interpolation) into logo mark                | logo fades in (300–600)                        |
| 1100–1800                              | « PawStudy » letters, 50 ms stagger, opacity + 6 px rise           | wordmark together (400–700)                    |
| 1500–2300                              | Dr. Paw peeks up from bottom, adjusts stethoscope, winks           | (skipped)                                      |
| 1600–2800                              | motivational line fades in; progress bar tracks real DB/asset load | progress bar (until ready)                     |
| ≥ 2800 _or_ ready (whichever is later) | fade to theme picker                                               | fade to Home at ≤ 1200                         |

Tap anywhere skips to "ready" immediately. If loading takes longer than the animation, the cat idles and the bar keeps moving (no fake 100 %). With reduced motion: static logo + 200 ms fade.

### 9.2 Review loop

```
[card in]─0ms──────────────────────────► front interactive immediately
           cat: thinking ──1.5 s──► play loop ──15 s──► curious lean
[reveal]   tap ► 3D flip rotateY 0→180 (400 ms, perspective 1000px; reduced: cross-fade 150 ms)
           cat: reveal (400 ms)
[rate]     input accepted at t=0; DB write queued
   t 0–250  card flies off in swipe direction (button press = flies the matching direction)
   t 0–900  cat reaction (interruptible)
   t 150–700 transition cats bring next card (variant by rating; "courtes" = 250 ms slide; "désactivées" = instant)
           next card is already interactive from t=150 (tap during transition = skip to end)
[undo]     card flies back in reverse (250 ms), toast « Carte restaurée »
```

### 9.3 Swipe mechanics

- Drag starts only after 8 px of movement, and not within 16 px of the screen edges (avoids the browser back-gesture).
- Direction is locked by the dominant axis after 24 px. The card rotates `x / 20` degrees, max 12°.
- Label opacity = `min(1, distance / threshold)`. Threshold = 30 % of card width horizontally, 22 % of card height vertically, **or** velocity > 600 px/s.
- Release under the threshold: spring back (`snapBack`). Over the threshold: commit + haptic `vibrate(10)`.
- Swipes are only enabled on the **back** of the card (front: tap = flip), so a stray swipe can't rate an unseen card.

### 9.4 Paw-tap layer

- One fixed full-screen layer, `pointer-events: none`, `pointerdown` listener on `document` (capture, passive).
- Pool of **8** pre-created SVG nodes, reused round-robin. Each spawn sets `transform: translate(x,y) rotate(r) scale(.6)` → `scale(1)` (120 ms) → opacity 0 (600 ms) with 2–3 toe-bean sparkles.
- Drag trail: from `pointermove` while a pointer is down, a small paw every 40 px, alternating left/right offset (like real footprints), using the same pool.
- Reduced motion / "Réduire les animations": a 4 px dot that fades over 200 ms, or off.

### 9.5 Level-up

Full-screen overlay (skippable, `aria-live="assertive"` announcement): background dims → cap flies up → new outfit item drops onto Dr. Paw with bounce → « Tu es maintenant **Interne** ! » → confetti paws (40 particles, canvas-free: CSS transforms on pooled nodes) → [Continuer]. Haptic `vibrate([30,60,30])`.

### 9.6 Performance rules for all animation

Animate only `transform` / `opacity`. Use `will-change` only during the animation. Pause every loop on `visibilitychange` and when off-screen (`IntersectionObserver`). Never more than ~40 animated nodes at once. Measured target: 60 fps on a mid-range Android, verified with Chrome DevTools 4× CPU throttle in Phase 6.

---

## 10. Data model

### 10.1 Content (static JSON, bundled & precached)

`content/decks/index.json`

```jsonc
{
  "modules": [
    {
      "id": "neuro",
      "title": "Neurologique",
      "icon": "brain",
      "order": 1,
      "decks": [
        {
          "id": "neuro.examen",
          "title": "L'examen neurologique",
          "file": "neurologique/examen-neurologique.json",
        },
      ],
    },
    {
      "id": "cardio",
      "title": "Cardiologie",
      "icon": "heart",
      "order": 2,
      "comingSoon": true,
      "decks": [],
    },
  ],
}
```

`content/decks/neurologique/examen-neurologique.json`

```jsonc
{
  "schemaVersion": 1,
  "id": "neuro.examen",
  "title": "L'examen neurologique",
  "source": "Sémiologie médicale – Faculté de Médecine SBA",
  "sections": [
    { "id": "intro", "title": "Introduction" },
    { "id": "marche", "title": "Marche" },
    { "id": "station", "title": "Station debout" },
    { "id": "motricite", "title": "Motricité" },
    { "id": "sensibilite", "title": "Sensibilité" },
    { "id": "coordination", "title": "Coordination" },
    { "id": "reflexes", "title": "Réflexes" },
    { "id": "nerfs", "title": "Nerfs crâniens" },
    { "id": "syndromes", "title": "Regroupement syndromique" },
  ],
  "cards": [
    {
      "id": "neuro.marche.cerebelleuse",
      "type": "basic",
      "section": "marche",
      "tags": ["marche", "cervelet"],
      "front": "Quel type de démarche observe-t-on dans une atteinte cérébelleuse ?",
      "back": "Démarche **ébrieuse**.",
      "source": { "page": 1 },
    },
    {
      "id": "neuro.intro.moelle-l2",
      "type": "cloze",
      "section": "intro",
      "tags": ["anatomie"],
      "text": "La moelle épinière descend jusqu'à {{c1::L2}}.",
      "source": { "page": 1 },
    },
    {
      "id": "neuro.motricite.hypertonie-elastique",
      "type": "qcm",
      "section": "motricite",
      "tags": ["tonus"],
      "question": "L'hypertonie élastique (spastique) oriente vers :",
      "options": ["Syndrome parkinsonien", "Syndrome pyramidal", "Syndrome cérébelleux"],
      "answers": [1],
      "explanation": "Hypertonie **spastique élastique** = syndrome pyramidal ; **rigide plastique** = syndrome parkinsonien.",
      "source": { "page": 1 },
    },
  ],
}
```

TypeScript (extends the brief's union with `source`, `image.alt`, and `review` flag):

```ts
type Base = {
  id: string;
  section: string;
  tags: string[];
  extra?: string;
  source?: { page: number; figure?: string };
  needsReview?: boolean;
};
type Card =
  | (Base & { type: 'basic'; front: string; back: string; image?: { src: string; alt: string } })
  | (Base & { type: 'cloze'; text: string }) // {{c1::…}}, {{c2::…::hint}}
  | (Base & {
      type: 'qcm';
      question: string;
      options: string[];
      answers: number[];
      explanation: string;
    });
```

- **Cloze → reviewable items:** each `cN` becomes its own scheduled item with ID `${card.id}#c${N}` (Anki behaviour).
- IDs are human-readable slugs, validated unique at build time (`npm run validate:content`, run in CI).
- The schema will be **adjusted to match the questions file** once it arrives (§13).

### 10.2 Device state (Dexie / IndexedDB, db name `pawstudy`, version 1)

| Table      | Key / indexes                                       | Fields                                                                                                                                                                                                                       |
| ---------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `progress` | `&itemId`, `deckId`, `due`, `state`, `[deckId+due]` | `itemId`, `deckId`, `section`, ts-fsrs `Card` fields (`due`, `stability`, `difficulty`, `elapsed_days`, `scheduled_days`, `learning_steps`, `reps`, `lapses`, `state`, `last_review`), `suspended`, `orphaned`               |
| `revlog`   | `++id`, `itemId`, `review`, `sessionId`             | ts-fsrs `ReviewLog` fields + `durationMs`, `mode: 'study' \| 'cram'`, `xp`                                                                                                                                                   |
| `sessions` | `++id`, `startedAt`                                 | `deckId`, `section?`, `mode`, `count`, `correct`, `xp`, `endedAt`                                                                                                                                                            |
| `profile`  | `&key` (singleton `"me"`)                           | `xp`, `level`, `streak`, `bestStreak`, `lastStudyDay` (YYYY-MM-DD, local, 4 am rollover), `freezeTokens`, `achievements: Record<id, date>`                                                                                   |
| `settings` | `&key`                                              | `theme`, `followSystem`, `newPerDay`, `maxReviewsPerDay`, `retention`, `learningSteps`, `relearningSteps`, `transitions: 'full' \| 'short' \| 'off'`, `reduceMotion`, `mascotAnimated`, `sound`, `haptics`, `hasSeenWelcome` |

- Progress rows are created **lazily** the first time an item is studied. "New" items = content items with no progress row.
- `localStorage` mirror: `ps.theme`, `ps.hasSeenWelcome`, `ps.reduceMotion` for first paint, before Dexie opens.
- `navigator.storage.persist()` is requested after the first completed session, to protect against eviction.
- **Export** = `{ app: "PawStudy", schemaVersion, exportedAt, progress, revlog, sessions, profile, settings }`. **Import** validates the schema, previews counts, and replaces data in one transaction.

---

## 11. FSRS integration plan

All scheduling maths comes from **ts-fsrs**. Our `src/srs/` is a thin wrapper:

```ts
// src/srs/scheduler.ts (sketch)
import { fsrs, generatorParameters, createEmptyCard, Rating, type Card as FsrsCard } from 'ts-fsrs';

export function makeScheduler(s: Settings) {
  return fsrs(
    generatorParameters({
      request_retention: s.retention, // default 0.90
      maximum_interval: 36500,
      enable_fuzz: true,
      enable_short_term: true,
      learning_steps: s.learningSteps, // default ['1m', '10m']
      relearning_steps: s.relearningSteps, // default ['10m']
    }),
  );
}
// preview(card, now)  -> f.repeat(card, now): the 4 outcomes (used for the interval labels)
// rate(card, now, r)  -> f.next(card, now, r): { card, log } persisted in one Dexie transaction
// undo(card, log)     -> f.rollback(card, log) + delete revlog row + revert XP/streak deltas
```

**Queue builder** (`src/srs/queue.ts`), Anki-like order, recomputed after each answer:

1. **Intraday learning/relearning** items whose `due ≤ now` (most overdue first).
2. **Reviews** due today (`due ≤ end of day`, 4 am rollover), up to `maxReviewsPerDay − reviewsDoneToday`, interleaved with:
3. **New** items in deck/section order, up to `newPerDay − newIntroducedToday` (counted from today's revlog). Interleave ratio ≈ 1 new per 4 reviews.
4. If only learning items remain but none is due yet: show « Prochaine carte dans 4 min ». The user can wait, or the cat naps.

- **Interval labels:** formatted from `preview()`: `< 1 min`, `6 min`, `1 h`, `1 j`, `4 j`, `2,3 mois`, `1,2 an` (French, comma decimals).
- **Cram mode:** a shuffled list of the selected scope. Ratings are logged with `mode: 'cram'` and **do not** call `f.next`. Wrong cards are re-queued at the end of the cram list.
- **QCM mapping:** all correct and no wrong option selected → pre-select _Bien_; otherwise _Encore_. The user confirms or changes it. Only the confirmed rating is scheduled.
- **Info sheet:** stability (j), difficulty (1–10), retrievability now (`f.get_retrievability`), due date, reps, lapses, last 10 reviews.
- **Optimisation later:** `revlog` keeps every field the FSRS optimizer needs. A future "Optimiser mes paramètres" button can run `@open-spaced-repetition/binding` (WASM) lazily once there are ≥ 400 reviews. Out of scope for v1.
- **Tests (Vitest):** queue limits, 4 am rollover, cloze expansion, undo restores the exact previous state, cram never mutates `progress`, interval label formatting, using a fake clock.

---

## 12. Gamification rules

| Rating               | XP (study)           | XP (cram) |
| -------------------- | -------------------- | --------- |
| Encore               | 2                    | 0         |
| Difficile            | 5                    | 1         |
| Bien                 | 10                   | 2         |
| Facile               | 12                   | 2         |
| Finish today's queue | +50 bonus (once/day) | –         |

Cram XP is reduced so XP can't be farmed and the level always reflects real spaced study.

| Level               | XP from | Unlocks on Dr. Paw     |
| ------------------- | ------- | ---------------------- |
| 1. Chaton Externe   | 0       | stethoscope only       |
| 2. Externe          | 150     | white coat             |
| 3. Interne          | 500     | name badge « Dr. Paw » |
| 4. Résident         | 1 200   | surgical cap           |
| 5. Chef de clinique | 2 500   | head mirror            |
| 6. Maître-assistant | 4 500   | glasses                |
| 7. Professeur       | 7 500   | golden stethoscope     |

Calibration: one ~80-card deck studied daily gives about 150–300 XP/day in the first week, then less. So Externe comes on day 1, Interne within a week, and Professeur after roughly 5–7 weeks of regular study. Thresholds live in one config file and are easy to tune.

- **Streak:** a day counts if ≥ 1 study-mode review happened (4 am rollover). Every 7-day streak earns 1 « patte de secours » (streak freeze, max 2) that is used automatically on a missed day. On a lost streak, Dr. Paw says « On repart ensemble ? 🐾 ». No sad face, no shame.
- **Achievements (v1):** Première carte · 10 cartes · 100 cartes · Section maîtrisée (all items of a section with stability ≥ 21 j) · Deck complet vu · 7 jours · 30 jours · Série de 20 · Noctambule (session after 23 h) · Lève-tôt (before 7 h).

---

## 13. Open questions & decisions needed

1. **Questions file (blocking for Phase 4).** `content/questions/` is empty. The brief says to copy its exact style and adapt the schema to it. Please add it (PDF, Word, image or text is fine). Phases 1–3 can go ahead without it, using ~10 placeholder cards taken from the course.
2. **React 19 instead of 18:** OK? (§2)
3. **Colour adjustments** for contrast (§6.1): OK to use `#A84F68` as the pink button colour and `#E0525B` as red text on dark?
4. **Course ambiguities** to settle with Dr. Ilhem before writing those cards (§14.2).
5. **"Suivre le système"** maps dark → Nuit Rubis and light → Douceur Pastel. OK?
6. **Branch / deploy:** I work on `claude/zen-hawking-wtpw55`. The Pages workflow deploys from `main`, so for each phase I'll open a PR into `main` for you to merge (or tell me if you prefer deploying from this branch).

---

## 14. Content analysis of the course

### 14.1 Coverage map (what the deck will contain, strictly from the PDF)

| Section                  | Source           | Key facts (card material)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Est. cards                    |
| ------------------------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| Introduction             | p.1 §I           | SNC: cerveau (2 hémisphères), tronc cérébral, cervelet (fosse postérieure), moelle jusqu'à L2. SNP: nerfs crâniens (12 paires) + nerfs périphériques. 4 objectifs of the exam (reconnaître les symptômes → syndromes → diagnostic topographique → orienter les examens complémentaires à visée étiologique)                                                                                                                                                                                                                                                                    | 8                             |
| Marche                   | p.1 §II          | What is examined (vitesse, amplitude, régularité du pas, orientation, demi-tour, balancement des bras, ligne droite). Talons = loges antérolatérales; pointe des pieds = loge postérieure. Talonnante = proprioceptif; ébrieuse = cérébelleux; en fauchant = pyramidal (hémiplégie ancienne)                                                                                                                                                                                                                                                                                   | 10                            |
| Station debout           | p.1 §III         | Procedure (pieds joints, bras tendus à l'horizontale, yeux ouverts puis fermés); observe axe du corps (oscillations, déviation latéralisée); anomalies = atteinte vestibulaire, proprioceptive ou cérébelleuse                                                                                                                                                                                                                                                                                                                                                                 | 5                             |
| Motricité                | p.1 §IV + p.6    | Force: douleur, déficit, fatigabilité; amyotrophie, hypertrophie, fasciculations; comparatif D/G. Tonus: résistance à la mobilisation passive; spastique élastique = pyramidal; rigide plastique = parkinsonien; hypotonie (déficits périphériques, phase initiale de lésion cortico-spinale, cérébelleux). Parésie/plégie vocabulary (mono-, para-, hémi-, tétra-). Figure p.6                                                                                                                                                                                                | 16                            |
| Sensibilité              | p.1 §V           | Superficielle: tactile, douloureuse, thermique (chaud/froid). Profonde: vibratoire (diapason sur saillies osseuses: rotules, tibia, coude) + sens de position du gros orteil                                                                                                                                                                                                                                                                                                                                                                                                   | 6                             |
| Coordination             | p.2 §VI + p.5    | Doigt-nez (or lobe de l'oreille) for upper limbs; talon-genou for lower limbs (patient allongé, talon sur genou opposé, le plus vite possible, then down the crête tibiale)                                                                                                                                                                                                                                                                                                                                                                                                    | 5                             |
| Réflexes                 | p.2 §VII + p.3–4 | ROT MS: bicipital, stylo-radial, tricipital, cubito-pronateur; MI: rotulien, achilléen. Présents/normaux, vifs, abolis. **Figures:** root levels C5 bicipital, C6 stylo-radial, C7 tricipital, C8 cubito-pronateur, L4 rotulien, S1 achilléen; response of each (flexion/extension/pronation). Cutanéo-muqueux: plantaire (normal = flexion), Babinski (extension lente du gros orteil ± éventail = pyramidal), abdominaux (stimulation transversale, pointe mousse), naso-palpébral (fermeture bilatérale des paupières à la percussion de la racine du nez), cornéen (coton) | 24                            |
| Nerfs crâniens           | p.2 §VIII        | I odorat; II acuité visuelle, couleurs, champ visuel; III/IV/VI oculomotricité; V algies de la face; VII motricité faciale/paralysie faciale; VIII équilibre + audition (vestibulo-cochléaire); IX, X, XI mixtes: phonation, déglutition; XII                                                                                                                                                                                                                                                                                                                                  | 12                            |
| Regroupement syndromique | p.2 §IX          | Definition (signes fonctionnels et physiques with same physiopathological meaning and/or same localising value); examples (confusionnel; médullaire, cérébelleux, pyramidal, extrapyramidal)                                                                                                                                                                                                                                                                                                                                                                                   | 5                             |
| **Total**                |                  |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | **≈ 91** (target band 60–100) |

### 14.2 Ambiguities found in the source (to confirm before Phase 4)

| #   | Where      | Issue                                                                                                                  | Proposed handling                                                                                                                                                                                                                             |
| --- | ---------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | §IV.3      | « la tetraparaplegie » is very likely a typo for _tétraplégie_                                                         | Card uses « tétraplégie », flagged `needsReview`                                                                                                                                                                                              |
| A2  | §IV.3      | « paraparésie … touche les 2 membres » does not say _inférieurs_. The p.6 figure shows paraplegia as lower limbs       | Card quotes the course wording, figure-based card says « membres inférieurs (figure) », flagged                                                                                                                                               |
| A3  | p.6        | Figure shows **Diplegia** (both upper limbs), which is not mentioned in the text                                       | No card unless Dr. Ilhem wants one                                                                                                                                                                                                            |
| A4  | §VII.1     | « Réflexe achilléen, nerf tibial »: unclear if _nerf tibial_ is a separate item or describes the achilléen             | Card: « Réflexe achilléen (nerf tibial) », flagged                                                                                                                                                                                            |
| A5  | p.4        | Root levels (C5–C8, L4, S1) come only from figures, not the text                                                       | Included (they are course material), with `source.figure`                                                                                                                                                                                     |
| A6  | §VII.1     | MS list says « cubito-pronateur » without « Réflexe » prefix                                                           | Harmless, normalised to « Réflexe cubito-pronateur »                                                                                                                                                                                          |
| A7  | §IV.2      | Hypotonie "à la période initiale d'une lésion de la voie cortico-spinale (syndrome pyramidal)": an exam-classic nuance | Dedicated card. Good trap for QCM                                                                                                                                                                                                             |
| A8  | p.3 tables | Small printed text in figure tables (position/percussion/réponse) is partly illegible                                  | Only clearly readable facts are used: e.g. bicipital → flexion de l'avant-bras; tricipital → extension; rotulien → extension de la jambe; achilléen → flexion plantaire; stylo-radial → flexion de l'avant-bras; cubito-pronateur → pronation |

### 14.3 Validation method (Phase 4)

Every card carries `source.page` (+ `figure`). A script lists each card next to the matching source sentence. I review them all and produce `content/REVIEW.md` listing every `needsReview` card for Dr. Ilhem. No fact is added that isn't in the PDF.

---

## 15. Folder structure

```
PawStudy/
├─ .github/workflows/deploy.yml        # build + test + deploy Pages on push to main
├─ content/
│  ├─ sources/neurologique.pdf
│  ├─ questions/                       # style reference (awaiting file)
│  ├─ decks/index.json
│  ├─ decks/neurologique/examen-neurologique.json
│  ├─ schema/deck.schema.json          # JSON Schema used by validate:content and editors
│  ├─ REVIEW.md                        # cards flagged for author review
│  └─ README.md                        # how to add a module/deck
├─ docs/CONCEPTION.md  docs/sketches/
├─ public/ icons/ (pwa-192, pwa-512, maskable, apple-touch), favicon.svg, favicon.ico
├─ scripts/validate-content.ts
├─ src/
│  ├─ main.tsx
│  ├─ app/        App.tsx, routes.tsx, providers (Theme, Settings, Db, Motion)
│  ├─ features/
│  │  ├─ splash/  welcome/ (theme picker, onboarding)  home/
│  │  ├─ review/  (ReviewScreen, CardView, SwipeCard, RatingBar, QcmView, ClozeView, SessionSummary, useReviewSession)
│  │  ├─ decks/   (ModuleList, DeckView, Browse)
│  │  ├─ stats/   (lazy)   settings/ (lazy)   gamification/ (xp, levels, streak, achievements, LevelUpOverlay)
│  ├─ mascot/     DrPaw.tsx, states.ts, Kitten.tsx, transitions/, playLoops/, mascot.css
│  ├─ brand/      Logo.tsx, icons.tsx
│  ├─ srs/        scheduler.ts, queue.ts, cloze.ts, format.ts
│  ├─ content/    loader.ts (lazy JSON import per deck), markdown.ts (tiny safe subset)
│  ├─ db/         db.ts (Dexie schema + migrations), repo.ts, backup.ts
│  ├─ theme/      tokens.css, nuit-rubis.css, douceur-pastel.css, ThemeProvider.tsx
│  ├─ i18n/       fr.ts, index.ts (t() helper; ar/en later)
│  ├─ ui/         Button, Sheet, Toast, ProgressRing, TabBar, Skeleton, PawTapLayer, Toggle
│  └─ lib/        haptics.ts, sound.ts (lazy), motionPrefs.ts, date.ts (4 am rollover)
└─ tests/ unit (vitest) + e2e/first-launch.spec.ts (Playwright, Pixel 5 profile)
```

The **light Markdown** in card text uses a tiny whitelist parser (bold, italic, lists, line breaks) with no HTML passthrough. There's no `dangerouslySetInnerHTML` on raw content.

---

## 16. Performance & accessibility budget

| Metric                 | Budget                                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Initial JS (gzip)      | < 200 KB (estimate ≈ 150 KB: React 19 ~60, motion/LazyMotion ~20, Dexie ~30, router ~15, ts-fsrs ~10, app ~20). Stats & Settings lazy |
| Fonts                  | 2 variable woff2, latin subsets, ≈ 90 KB total, `font-display: swap`, preloaded                                                       |
| Total precache         | < 1.5 MB                                                                                                                              |
| LCP (Moto G-class, 4G) | < 2.0 s · CLS < 0.05 · INP < 150 ms                                                                                                   |
| Lighthouse mobile      | ≥ 90 in all 4 categories                                                                                                              |
| Tap targets            | ≥ 44 × 44 px (rating buttons 48 px tall)                                                                                              |
| Feedback               | visual response < 100 ms for every input                                                                                              |

Accessibility: semantic landmarks, `aria-live="polite"` region announcing « Bien, prochaine révision dans 1 jour ». Card flip moves focus to the answer. QCM uses a checkbox group with a `<legend>`. Theme picker uses radio semantics. Visible 3 px focus ring (`--primary-fg` / `--primary-strong`). Everything works by keyboard (Space flip, 1–4 rate, Z undo, Esc close sheet). Decorative SVG is `aria-hidden`, and the mascot has a text equivalent only where it carries meaning. `prefers-reduced-motion` and the in-app toggle switch flips and swipes to fades and the cat to static poses. Zoom up to 200 % works without horizontal scroll.

---

## 17. Risks & mitigations

| Risk                                                                    | Impact | Mitigation                                                                                                |
| ----------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------- |
| Questions file missing → wrong card style                               | High   | Block only Phase 4. Ask now. Schema allows extension                                                      |
| Animation load janks on low-end Android                                 | High   | transform/opacity only, node pools, pause off-screen, 3 animation levels, test with 4× CPU throttle       |
| Animations slow down fast learners                                      | High   | Input never blocked. Tap skips. "courtes/désactivées" setting                                             |
| iOS Safari evicts IndexedDB of non-installed sites after ~7 days unused | Medium | Encourage install. `storage.persist()`. Prominent backup export. Gentle reminder if last backup > 14 days |
| Service-worker serves a stale deck after a content fix                  | Medium | `registerType: 'prompt'`, « Nouvelle version disponible » toast. Deck JSON is versioned in precache       |
| Content fix changes meaning and keeps old progress                      | Low    | Author can bump an ID (`…-v2`) to reset that card deliberately. Documented in content/README              |
| Swipe conflicts with system back gesture / scrolling                    | Medium | 16 px edge dead-zone, axis lock, swipes only on the answer side                                           |
| Mascot resembles an existing character                                  | Medium | Original design from scratch; no reference to the pastel image's character                                |
| Medical inaccuracy                                                      | High   | Strictly-from-source rule, `source.page` on every card, `needsReview` list for Dr. Ilhem                  |
| Scope creep (7 transitions, 6 play loops, 10 states)                    | Medium | Phase 2 ships 3 transitions + 3 play loops first. The rest are added in Phase 6 if the perf budget allows |
| GitHub Pages deep links                                                 | Low    | HashRouter                                                                                                |

---

## 18. Phase plan & definition of done

| Phase                      | Deliverable                                                                                                                                         | Done when                                                                                                         |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **0** Conception           | this document + logo sketch                                                                                                                         | **you approve**                                                                                                   |
| **1** Foundation           | Vite/React/TS, tokens + both themes, router, Dexie, PWA, CI deploy                                                                                  | "Hello PawStudy" live at `https://migueraoui.github.io/PawStudy/`, installable, works offline, theme toggle works |
| **2** Brand & first launch | logo set, Dr. Paw (10 states), kittens walk/run, 3 transitions, 3 play loops, PawTapLayer, splash, theme picker, onboarding                         | first-launch flow on a phone feels right. Reduced motion OK                                                       |
| **3** Study loop           | content loader, FSRS, queue, review screen (flip, swipe, buttons, intervals, undo, QCM, cloze), summary, keyboard                                   | unit tests green. 10 placeholder cards reviewable end-to-end, progress survives reload                            |
| **4** Content              | full Neurologique deck (≈ 90 items) + `REVIEW.md` + content README + validator in CI                                                                | every card traceable to a page. Flagged list delivered                                                            |
| **5** Gamification & stats | XP, levels & outfits, streak + freezes, achievements, stats screen                                                                                  | level-up and streak verified with a fake clock                                                                    |
| **6** Polish & QA          | a11y audit, Lighthouse, Playwright e2e (first launch → theme → 5 cards → reload → progress kept), remaining transitions/play loops, real-phone pass | all budgets in §16 met, e2e green in CI                                                                           |

Each phase ends with commits pushed, the Pages deploy checked, and a short "what to test on your phone" note.

### 18.1 Implementation notes (Phases 2–6)

- **Phase 2:** all 13 Dr. Paw states, 8 kitten poses, all 6 transitions and all 6 play loops shipped (not
  only 3 of each). « Galerie des animations » at `#/lab` (Réglages → Voir les animations) shows every one.
- **Phase 3:** the review screen derives per-card UI state from the card sequence number instead of
  resetting it in effects. Space/Entrée on a focused button or QCM option is left to that control.
  Undo also drops the undone answer's reactions. Review toasts sit at the foot of the card so Dr. Paw's
  reactions stay visible.
- **Phase 4:** 92 cards / 106 review items. The questions file is still missing (§14), so the card style
  will need a pass once it arrives. 3 cards are flagged in `content/REVIEW.md`.
- **Phase 5:** « mastered » = review state with stability ≥ 21 days (one helper, used everywhere).
  Stats use one hue per theme; the heat-map ramps were checked with a palette validator. Every chart has
  a « Voir les données » table.
- **Phase 6:** the e2e suite runs on the production build (`npm run e2e`) and includes an axe WCAG 2.2 AA
  scan of every screen in both themes. The review screen is code-split and prefetched when idle:
  initial JS is 187 KB gzip. Not done here: Lighthouse and the real-phone pass (to do on a device).
