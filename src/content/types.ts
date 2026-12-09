/** Deck file format: see content/README.md and content/schema/deck.schema.json. */
interface CardBase {
  id: string;
  section: string;
  tags: string[];
  extra?: string;
  source?: { page: number; figure?: string };
  /** content still to be confirmed by the author (listed in content/REVIEW.md) */
  needsReview?: boolean;
}

export interface BasicCard extends CardBase {
  type: 'basic';
  front: string;
  back: string;
  image?: { src: string; alt: string };
}

export interface ClozeCard extends CardBase {
  type: 'cloze';
  /** « La moelle épinière descend jusqu'à {{c1::L2}}. » (optional hint: {{c1::L2::vertèbre}}) */
  text: string;
}

export interface QcmCard extends CardBase {
  type: 'qcm';
  question: string;
  options: string[];
  /** indexes of the correct options */
  answers: number[];
  explanation: string;
}

export type ContentCard = BasicCard | ClozeCard | QcmCard;

export interface DeckSection {
  id: string;
  title: string;
}

export interface DeckFile {
  schemaVersion: 1;
  id: string;
  title: string;
  source?: string;
  sections: DeckSection[];
  cards: ContentCard[];
}

export interface ModuleEntry {
  id: string;
  title: string;
  icon: 'brain' | 'heart' | 'lungs';
  order: number;
  comingSoon?: boolean;
  decks: { id: string; title: string; file: string }[];
}

export interface DeckIndex {
  modules: ModuleEntry[];
}

/** One schedulable unit: a basic/QCM card, or one cloze deletion of a cloze card. */
export interface ReviewItem {
  itemId: string;
  deckId: string;
  section: string;
  card: ContentCard;
  /** for cloze cards: which {{cN::}} is hidden */
  clozeIndex?: number;
  /** position in the deck, used to introduce new cards in course order */
  order: number;
}
