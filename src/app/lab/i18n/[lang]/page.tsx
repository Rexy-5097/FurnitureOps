import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import PieceVisual from '@/features/lab/components/PieceVisual';
import { CONTAINER, Eyebrow } from '@/features/lab/components/StateViews';
import { listItems } from '@/features/lab/data/store';
import { LOCALES, LOCALE_NAMES, isLocale, type Locale } from '@/features/lab/i18n/config';
import DocumentLang from '@/features/lab/i18n/DocumentLang';
import { getDictionary } from '@/features/lab/i18n/dictionaries';
import { formatInr, formatLongDate, interpolate, plural } from '@/features/lab/i18n/format';
import { cx } from '@/features/lab/utils/format';

/**
 * Internationalised route /lab/i18n/[lang] (INT257 Unit VI).
 * - generateStaticParams pre-renders one page per language (SSG + ISR)
 * - dynamicParams = false: any other language code is a 404
 * - the dictionary for the requested language is loaded on the server only
 * - visiting /lab/i18n is redirected by the middleware using Accept-Language
 */
export const revalidate = 60;
export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

type Props = { params: { lang: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!isLocale(params.lang)) return {};
  const t = await getDictionary(params.lang);
  return {
    title: t.meta.title,
    description: t.meta.description,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `/lab/i18n/${l}`])) },
  };
}

export default async function I18nPage({ params }: Props) {
  if (!isLocale(params.lang)) notFound();
  const lang: Locale = params.lang;
  const t = await getDictionary(lang);
  const items = (await listItems({ sort: 'price-desc' })).slice(0, 6);

  return (
    // lang attribute so screen readers and fonts switch language correctly.
    <main lang={lang} className={`${CONTAINER} pt-12`}>
      <DocumentLang lang={lang} />
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <Eyebrow>{t.eyebrow}</Eyebrow>
          <h1 className="mt-2 text-[3rem] leading-[1.05] sm:text-[4rem]">{t.title}</h1>
          <p className="mt-4 text-[16px] leading-relaxed text-lab-muted">{t.intro}</p>
        </div>
        <nav aria-label={t.language} className="flex shrink-0 gap-1 rounded-full border border-lab-line p-1">
          {LOCALES.map((l) => (
            <Link
              key={l}
              href={`/lab/i18n/${l}`}
              hrefLang={l}
              lang={l}
              aria-current={l === lang ? 'page' : undefined}
              className={cx('rounded-full px-4 py-2 text-sm font-semibold', l === lang ? 'bg-lab-forest text-lab-on-dark' : 'text-lab-muted hover:text-lab-ink')}
            >
              {LOCALE_NAMES[l]}
            </Link>
          ))}
        </nav>
      </header>

      <section className="mt-12">
        <div className="mb-6 flex items-baseline justify-between">
          <h2 className="text-[2.2rem] leading-none">{t.featured}</h2>
          <p className="text-sm text-lab-muted">{plural(t.pieces, items.length, lang)}</p>
        </div>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3">
          {items.map((item) => {
            const stock =
              item.quantity_available === 0
                ? t.soldOut
                : item.quantity_available <= 2
                  ? interpolate(t.lastN, { n: item.quantity_available })
                  : t.inStock;
            return (
              <li key={item.id}>
                <PieceVisual item={item} className="aspect-[4/3] w-full rounded-2xl" />
                <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-lab-muted">{t.categories[item.category]}</p>
                <p className="mt-1 text-[15px] font-semibold">{item.name}</p>
                <p className="mt-1 flex items-baseline justify-between gap-3 text-sm">
                  <span className="tabular-nums">{formatInr(item.price, lang)}</span>
                  <span className={item.quantity_available === 0 ? 'text-lab-danger' : 'text-lab-moss'}>{stock}</span>
                </p>
                <p className="mt-0.5 text-xs text-lab-muted">{interpolate(t.listed, { date: formatLongDate(item.created_at, lang) })}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-16 rounded-[24px] bg-lab-sage p-8">
        <h2 className="text-[2rem] leading-none">{t.howTitle}</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-lab-muted">
          {t.how.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <Link href="/lab" className="mt-6 inline-block text-sm font-semibold underline underline-offset-4">
          {t.back}
        </Link>
      </section>
    </main>
  );
}
