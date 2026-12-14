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

export interface DeckEntry {
  id: string;
  title: string;
  /** bundled copy: path under content/decks/ (absent in the Firestore catalog) */
  file?: string;
  /** Firestore copy: sha-256 of the deck JSON */
  hash?: string;
  /** number of cards (Firestore catalog only) */
  cards?: number;
  /** id of the module part the course belongs to (see ModuleEntry.parts) */
  part?: string;
}

/** A group of courses inside a module (« Sémiologie », « Radiologie »…). */
export interface ModulePart {
  id: string;
  title: string;
}

export interface ModuleEntry {
  id: string;
  title: string;
  icon: 'brain' | 'heart' | 'lungs';
  order: number;
  comingSoon?: boolean;
  /** optional: the module's parts, in display order; each deck names its part */
  parts?: ModulePart[];
  decks: DeckEntry[];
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
