const COURSE = /^Cours\s+(\d+)\s*[·:–-]\s*(.+)$/u;

/** « Cours 7 · Troubles de la sensibilité » → { num: '7', name: 'Troubles de la sensibilité' }. */
export function splitCourseTitle(title: string): { num: string | null; name: string } {
  const [, num, name] = COURSE.exec(title) ?? [];
  return num && name ? { num, name } : { num: null, name: title };
}
