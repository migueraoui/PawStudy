import type { Grade } from 'ts-fsrs';

export type TransitionVariant =
  'walkPush' | 'trotCarry' | 'kittenRun' | 'chasePaw' | 'slide' | 'stethDrag';

/** Duration (ms) of each full transition. Kept within 450–700 ms so fast learners are never slowed down. */
export const TRANSITION_MS: Record<TransitionVariant, number> = {
  walkPush: 650,
  stethDrag: 620,
  trotCarry: 560,
  chasePaw: 560,
  slide: 520,
  kittenRun: 500,
};

const BY_RATING: Record<1 | 2 | 3 | 4, TransitionVariant[]> = {
  1: ['walkPush', 'stethDrag'],
  2: ['stethDrag', 'walkPush'],
  3: ['trotCarry', 'chasePaw', 'slide'],
  4: ['kittenRun', 'slide', 'chasePaw'],
};

/** Pick a variant for the rating, never the same one twice in a row. */
export function pickTransition(
  rating: Grade,
  previous: TransitionVariant | null,
  rnd = Math.random,
): TransitionVariant {
  const options = BY_RATING[rating as 1 | 2 | 3 | 4].filter((v) => v !== previous);
  const list = options.length > 0 ? options : BY_RATING[rating as 1 | 2 | 3 | 4];
  return list[Math.floor(rnd() * list.length)] ?? 'trotCarry';
}

export type PlayLoopKind = 'yarn' | 'tail' | 'leaf' | 'question' | 'hammer' | 'nap';
export const PLAY_LOOPS: PlayLoopKind[] = ['yarn', 'tail', 'leaf', 'question', 'hammer', 'nap'];

export function pickPlayLoop(previous: PlayLoopKind | null, rnd = Math.random): PlayLoopKind {
  const options = PLAY_LOOPS.filter((p) => p !== previous);
  return options[Math.floor(rnd() * options.length)] ?? 'yarn';
}
