const nf1 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

/** French interval label: « < 1 min », « 6 min », « 3 h », « 4 j », « 2,3 mois », « 1,2 an ». */
export function formatInterval(now: Date, due: Date): string {
  const ms = Math.max(0, due.getTime() - now.getTime());
  const min = ms / 60_000;
  if (min < 1) return '< 1 min';
  if (min < 60) return `${Math.round(min)} min`;
  const h = min / 60;
  if (h < 24) return `${Math.round(h)} h`;
  const d = h / 24;
  if (d < 30) return `${Math.round(d)} j`;
  const mo = d / 30.44;
  if (mo < 12) return `${nf1.format(mo)} mois`;
  const y = d / 365.25;
  return `${nf1.format(y)} an${y >= 2 ? 's' : ''}`;
}

/** « 4 min » style countdown for the learning-step wait screen. */
export function formatWait(now: Date, until: Date): string {
  const min = Math.max(1, Math.ceil((until.getTime() - now.getTime()) / 60_000));
  return min < 60 ? `${min} min` : `${Math.round(min / 60)} h`;
}
