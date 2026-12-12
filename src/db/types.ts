import type { Card as FsrsCard, ReviewLog as FsrsReviewLog } from 'ts-fsrs';

export type ThemeId = 'nuit-rubis' | 'douceur-pastel';
export type TransitionsLevel = 'full' | 'short' | 'off';

export interface Settings {
  theme: ThemeId;
  /** @deprecated no longer read: the app always keeps the chosen theme. Kept for old saves. */
  followSystem: boolean;
  newPerDay: number;
  maxReviewsPerDay: number;
  /** FSRS desired retention, 0.70–0.97 */
  retention: number;
  learningSteps: string[];
  relearningSteps: string[];
  transitions: TransitionsLevel;
  reduceMotion: boolean;
  mascotAnimated: boolean;
  sound: boolean;
  haptics: boolean;
  hasSeenWelcome: boolean;
  /** when the student last changed a setting (ms; 0 = never): the newest settings win in sync */
  settingsAt?: number;
}

/** Scheduling state of one reviewable item (a basic/QCM card, or one cloze deletion). */
export interface ProgressRow extends FsrsCard {
  /** card id, or `${cardId}#c${n}` for cloze deletions */
  itemId: string;
  deckId: string;
  section: string;
  suspended: boolean;
  /** content item no longer exists in the deck (kept so progress comes back if re-added) */
  orphaned: boolean;
}

export interface RevlogRow extends FsrsReviewLog {
  id?: number;
  itemId: string;
  deckId: string;
  durationMs: number;
  mode: 'study' | 'cram';
  xp: number;
  sessionId: number;
}

export interface SessionRow {
  id?: number;
  deckId: string;
  section?: string;
  mode: 'study' | 'cram';
  startedAt: Date;
  endedAt?: Date;
  count: number;
  correct: number;
  xp: number;
}

export interface ProfileRow {
  key: 'me';
  xp: number;
  level: number;
  streak: number;
  bestStreak: number;
  /** YYYY-MM-DD in local time with a 4 am day rollover */
  lastStudyDay: string | null;
  freezeTokens: number;
  /** achievement id → ISO date unlocked */
  achievements: Record<string, string>;
  /** study-mode reviews ever */
  totalReviews: number;
  /** study day on which the « queue finished » bonus was last given */
  bonusDay: string | null;
  /** first name shown across the app (« Bonsoir Ilhem ») */
  name?: string | null;
  /** when the name was last changed (ms): the newest name wins when phones sync */
  nameAt?: number;
}

export interface SettingsRow extends Settings {
  key: 'app';
}

/**
 * Course content downloaded from Firestore (`content/catalog` and its `decks`):
 * id 'catalog' holds the module list, any other id one deck. Not personal data:
 * kept on logout, never synced back.
 */
export interface ContentRow {
  id: string;
  /** deck: sha-256 of its JSON, set by scripts/upload-content.mjs; catalog: '' */
  hash: string;
  json: string;
  savedAt: number;
}
