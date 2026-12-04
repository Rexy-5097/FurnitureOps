'use client';

import { useEffect } from 'react';
import { DEFAULT_LOCALE, type Locale } from './config';

/**
 * Sets <html lang> for a page rendered in another language.
 *
 * The root layout owns <html> and renders lang="en" for the whole site;
 * reading the language there would make every page dynamic. Instead the
 * localised page renders this component:
 *   - the inline script corrects the attribute while the HTML is still being
 *     parsed, so it is right before the page is shown or read aloud;
 *   - the effect keeps it right on client-side navigation between languages
 *     and puts back the site default (what the root layout renders) when
 *     leaving the page. The default, not the value seen on mount: the inline
 *     script has already changed it by then.
 */
export default function DocumentLang({ lang }: { lang: Locale }) {
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('lang', lang);
    return () => root.setAttribute('lang', DEFAULT_LOCALE);
  }, [lang]);

  return (
    <script
      // `lang` is one of the fixed LOCALES, never user input.
      dangerouslySetInnerHTML={{ __html: `document.documentElement.lang=${JSON.stringify(lang)}` }}
    />
  );
}
