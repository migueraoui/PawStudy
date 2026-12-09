import { fr } from './fr';

/** Active string table. Only French for now. */
export const t = fr;

/** Replace `{name}` placeholders: fmt('Version {version}', { version: '1.0' }). */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}
