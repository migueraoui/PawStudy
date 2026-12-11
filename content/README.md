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

## Publier un nouveau cours (PDF → questions → Firebase)

Les cours et les questions sont stockés dans **Firestore** (`content/catalog` et
`content/catalog/decks/{id}`). L'app les télécharge toute seule à la connexion : pas besoin
de réinstaller ni de vider le cache.

1. Le PDF du cours va dans `content/sources/` (ex. `cardiologie.pdf`).
2. Les questions sont rédigées depuis ce PDF uniquement, dans `content/decks/<module>/<deck>.json`.
3. Le deck est ajouté à `content/decks/index.json`. Retirer `comingSoon` du module s'il en avait un.
4. `npm run validate:content` doit passer (la CI le vérifie aussi).
5. Pull request, puis merge sur `main` : la CI envoie les decks modifiés dans Firestore
   (`scripts/upload-content.ts`), puis met le site en ligne.

Seuls les decks dont le contenu a changé sont réécrits (comparaison par empreinte sha-256).
Pour voir ce qui partirait sans rien envoyer :

```bash
node scripts/upload-content.ts --dry-run
```

**Ne jamais renommer l'`id` d'une carte déjà publiée** : la progression d'Ilhem y est rattachée.
On peut corriger le texte d'une carte en gardant son `id`.
