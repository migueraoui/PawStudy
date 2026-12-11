/** Date fields per table: JSON (Firestore) turns them into ISO strings, revive turns them back. */
export const DATE_FIELDS = {
  progress: ['due', 'last_review'],
  revlog: ['review', 'due', 'last_review'],
  sessions: ['startedAt', 'endedAt'],
} as const;

export function revive<T>(rows: unknown, fields: readonly string[]): T[] {
  if (!Array.isArray(rows)) throw new Error('table manquante');
  return rows.map((r) => {
    if (!r || typeof r !== 'object') throw new Error('ligne invalide');
    const out: Record<string, unknown> = { ...(r as Record<string, unknown>) };
    for (const f of fields) {
      const v = out[f];
      if (v === undefined || v === null) continue;
      const d = new Date(v as string);
      if (Number.isNaN(d.getTime())) throw new Error(`date invalide (${f})`);
      out[f] = d;
    }
    return out as T;
  });
}
