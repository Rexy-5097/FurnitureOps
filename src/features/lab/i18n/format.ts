import { LOCALE_TAGS, type Locale } from './config';

/** Locale-aware formatting helpers built on the standard Intl APIs. */

/** Replaces {name} placeholders. */
export const interpolate = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? `{${key}}`));

export const formatInr = (amount: number, locale: Locale) =>
  new Intl.NumberFormat(LOCALE_TAGS[locale], { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);

export const formatLongDate = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(LOCALE_TAGS[locale], { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));

/** Chooses the plural form ("one" / "other") with Intl.PluralRules. */
export const plural = (forms: { one: string; other: string }, n: number, locale: Locale) => {
  const rule = new Intl.PluralRules(LOCALE_TAGS[locale]).select(n);
  return interpolate(rule === 'one' ? forms.one : forms.other, {
    n: new Intl.NumberFormat(LOCALE_TAGS[locale]).format(n),
  });
};
