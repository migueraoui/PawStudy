/**
 * All UI strings (French). Keep every user-facing string here so Arabic/English
 * can be added later as sibling files with the same shape.
 */
export const fr = {
  app: {
    name: 'PawStudy',
    credits: 'Made by Dr. Ilhem & Dev. Ilyes',
    version: 'Version {version}',
  },
  nav: {
    label: 'Navigation principale',
    home: 'Accueil',
    review: 'Réviser',
    decks: 'Decks',
    stats: 'Stats',
    settings: 'Réglages',
  },
  home: {
    greetingMorning: 'Bonjour',
    greetingEvening: 'Bonsoir',
    today: "Aujourd'hui",
    newCards: 'nouvelles',
    learning: 'en cours',
    reviews: 'à revoir',
    reviewNow: 'Réviser maintenant',
    comingSoon: 'Les cartes arrivent bientôt',
    phaseNote: 'PawStudy est en construction : les révisions arrivent à la prochaine étape.',
  },
  review: {
    title: 'Réviser',
    empty: 'Aucune carte pour le moment.',
    backHome: "Retour à l'accueil",
  },
  decks: {
    title: 'Decks',
    modules: 'Modules',
    soon: 'Bientôt',
  },
  stats: {
    title: 'Statistiques',
    empty: 'Tes statistiques apparaîtront après ta première séance.',
  },
  settings: {
    title: 'Réglages',
    appearance: 'Apparence',
    theme: 'Thème',
    followSystem: 'Suivre le système',
    followSystemHint: 'Sombre → Nuit Rubis, clair → Douceur Pastel',
    about: 'À propos',
  },
  themes: {
    'nuit-rubis': 'Nuit Rubis',
    'douceur-pastel': 'Douceur Pastel',
  },
  pwa: {
    updateAvailable: 'Nouvelle version disponible.',
    reload: 'Mettre à jour',
    offlineReady: 'PawStudy fonctionne maintenant hors ligne.',
    dismiss: 'Fermer',
  },
  modules: {
    neuro: 'Neurologique',
    cardio: 'Cardiologie',
    pneumo: 'Pneumologie',
  },
} as const;

export type Strings = typeof fr;
