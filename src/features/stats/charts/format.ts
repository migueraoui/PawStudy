import { studyDayKey, addDaysKey } from '../../../lib/date';
import { t } from '../../../i18n';

const dayFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const longFmt = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'short' });

export function keyToDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 0, (m ?? 1) - 1, d ?? 1);
}

/** « 9 déc. », or « auj. » / « demain » near today. */
export function shortDay(key: string, now = new Date()): string {
  const today = studyDayKey(now);
  if (key === today) return t.stats.todayShort;
  if (key === addDaysKey(today, 1)) return t.stats.tomorrow;
  return dayFmt.format(keyToDate(key));
}

export const longDay = (key: string) => longFmt.format(keyToDate(key));
export const monthName = (key: string) => monthFmt.format(keyToDate(key));

/** Clean axis maximum: 1, 2, 5 × 10ⁿ at or above `max`. */
export function niceMax(max: number): number {
  if (max <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= max) return m * p;
  return 10 * p;
}
