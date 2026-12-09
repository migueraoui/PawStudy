import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  type Card,
  type FSRS,
  type Grade,
  type StepUnit,
} from 'ts-fsrs';
import type { Settings } from '../db/types';

export { Rating, State } from 'ts-fsrs';
export type { Grade } from 'ts-fsrs';

export const GRADES: Grade[] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];

type SchedulerSettings = Pick<Settings, 'retention' | 'learningSteps' | 'relearningSteps'>;

let cached: { key: string; f: FSRS } | null = null;

/** ts-fsrs instance for the user's settings (memoised). All FSRS maths lives in ts-fsrs. */
export function getScheduler(s: SchedulerSettings): FSRS {
  const key = `${s.retention}|${s.learningSteps.join(',')}|${s.relearningSteps.join(',')}`;
  if (cached?.key === key) return cached.f;
  const f = fsrs(
    generatorParameters({
      request_retention: s.retention,
      maximum_interval: 36500,
      enable_fuzz: true,
      enable_short_term: true,
      learning_steps: s.learningSteps as StepUnit[],
      relearning_steps: s.relearningSteps as StepUnit[],
    }),
  );
  cached = { key, f };
  return f;
}

export function newCard(now: Date): Card {
  return createEmptyCard(now);
}

/** Next due date for each of the 4 answers (used for the interval labels under the buttons). */
export function previewDue(f: FSRS, card: Card, now: Date): Record<Grade, Date> {
  const preview = f.repeat(card, now);
  return {
    [Rating.Again]: preview[Rating.Again].card.due,
    [Rating.Hard]: preview[Rating.Hard].card.due,
    [Rating.Good]: preview[Rating.Good].card.due,
    [Rating.Easy]: preview[Rating.Easy].card.due,
  } as Record<Grade, Date>;
}
