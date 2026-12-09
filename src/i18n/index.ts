import { fr } from './fr';

/** Active string table. Only French for now. */
export const t = fr;

/** Replace `{name}` placeholders: fmt('Version {version}', { version: '1.0' }). */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

const pluralRules = new Intl.PluralRules('fr-FR');

/** French plural: plural(3, ['{n} carte', '{n} cartes']) → « 3 cartes » (0 and 1 are singular). */
export function plural(n: number, forms: readonly [string, string]): string {
  return fmt(pluralRules.select(n) === 'one' ? forms[0] : forms[1], { n });
}
