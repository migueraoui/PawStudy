# Contenu des decks

Chaque deck est un fichier JSON dans `content/decks/<module>/`, listé dans `content/decks/index.json`.
Le format est décrit par [`schema/deck.schema.json`](schema/deck.schema.json) et vérifié en CI par :

```bash
npm run validate:content
```

## Règles

- **Source unique** : chaque fait vient du cours PDF (`content/sources/`). Chaque carte porte `source.page`,
  et `source.figure` quand le fait vient d'une figure.
- **Identifiants stables** : `neuro.<section>.<slug>` (minuscules, chiffres, tirets). Ne jamais renommer
  un id publié : la progression des étudiants y est rattachée.
- **`needsReview: true`** : fait à confirmer par l'autrice. La liste est dans [`REVIEW.md`](REVIEW.md).
- Mise en forme : `**gras**`, `*italique*`, listes `- ` et `1. `.

## Types de cartes

| Type    | Champs                                                        | Éléments de révision       |
| ------- | ------------------------------------------------------------- | -------------------------- |
| `basic` | `front`, `back`, `image?`                                     | 1                          |
| `cloze` | `text` avec `{{c1::réponse}}` ou `{{c1::réponse::indice}}`    | 1 par numéro `cN` distinct |
| `qcm`   | `question`, `options` (2–6), `answers` (index), `explanation` | 1                          |

Champs communs : `id`, `section`, `tags`, `source`, `extra?` (note affichée au verso), `needsReview?`.
