import 'server-only';
import type { Locale } from './config';
import type { Dictionary } from './dictionaries/en';

// Each dictionary is its own chunk, loaded on the server only for the
// requested language (code splitting with dynamic import).
const loaders: Record<Locale, () => Promise<Dictionary>> = {
  en: () => import('./dictionaries/en').then((m) => m.default),
  hi: () => import('./dictionaries/hi').then((m) => m.default),
  fr: () => import('./dictionaries/fr').then((m) => m.default),
};

export const getDictionary = (locale: Locale) => loaders[locale]();
export type { Dictionary };
