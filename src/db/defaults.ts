import type { ProfileRow, Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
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
  hasSeenWelcome: false,
};

export const DEFAULT_PROFILE: ProfileRow = {
  key: 'me',
  xp: 0,
  level: 1,
  streak: 0,
  bestStreak: 0,
  lastStudyDay: null,
  freezeTokens: 0,
  achievements: {},
  totalReviews: 0,
  bonusDay: null,
  name: null,
  nameAt: 0,
};
