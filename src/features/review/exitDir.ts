import type { Grade } from 'ts-fsrs';

/** Direction a rated card flies off: ← Encore, ↓ Difficile, → Bien, ↑ Facile. */
export type ExitDir = { x: number; y: number };
export const EXIT_DIR: Record<Grade, ExitDir> = {
  1: { x: -1, y: 0 },
  2: { x: 0, y: 1 },
  3: { x: 1, y: 0 },
  4: { x: 0, y: -1 },
} as Record<Grade, ExitDir>;
