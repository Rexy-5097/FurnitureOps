/**
 * Internationalisation config (INT257 Unit VI). Edge-safe: imported by the
 * middleware to pick a language, and by the [lang] pages.
 */

export const LOCALES = ['en', 'hi', 'fr'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_COOKIE = 'fo_lab_locale';

/** BCP 47 tags used for Intl formatting. Prices stay in INR in every language. */
export const LOCALE_TAGS: Record<Locale, string> = { en: 'en-IN', hi: 'hi-IN', fr: 'fr-FR' };

export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', hi: 'हिन्दी', fr: 'Français' };

export const isLocale = (value: unknown): value is Locale =>
  typeof value === 'string' && (LOCALES as readonly string[]).includes(value);

/**
 * Picks the best supported locale from an Accept-Language header,
 * honouring q-values, e.g. "fr-CA,fr;q=0.9,en;q=0.8" → "fr".
 */
export function matchLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const ranked = acceptLanguage
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      return { base: tag.toLowerCase().split('-')[0], q: q ? Number(q.slice(2)) || 0 : 1 };
    })
    .filter(({ q }) => q > 0)
    .sort((a, b) => b.q - a.q);
  return ranked.map(({ base }) => base).find(isLocale) ?? DEFAULT_LOCALE;
}
