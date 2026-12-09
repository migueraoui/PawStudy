/** Study days roll over at 4 am local time (Anki convention), so a late-night session counts for that day. */
export const ROLLOVER_HOUR = 4;

export function studyDayStart(now: Date = new Date()): Date {
  const d = new Date(now);
  if (d.getHours() < ROLLOVER_HOUR) d.setDate(d.getDate() - 1);
  d.setHours(ROLLOVER_HOUR, 0, 0, 0);
  return d;
}

export function studyDayEnd(now: Date = new Date()): Date {
  const d = studyDayStart(now);
  d.setDate(d.getDate() + 1);
  return d;
}

/** 'YYYY-MM-DD' of the study day containing `now`. */
export function studyDayKey(now: Date = new Date()): string {
  const d = studyDayStart(now);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** Whole days between two study-day keys (b − a). */
export function daysBetween(a: string, b: string): number {
  const pa = a.split('-').map(Number);
  const pb = b.split('-').map(Number);
  const ta = Date.UTC(pa[0] ?? 0, (pa[1] ?? 1) - 1, pa[2] ?? 1);
  const tb = Date.UTC(pb[0] ?? 0, (pb[1] ?? 1) - 1, pb[2] ?? 1);
  return Math.round((tb - ta) / 86_400_000);
}

export function addDaysKey(key: string, days: number): string {
  const p = key.split('-').map(Number);
  const d = new Date(Date.UTC(p[0] ?? 0, (p[1] ?? 1) - 1, (p[2] ?? 1) + days));
  return d.toISOString().slice(0, 10);
}
