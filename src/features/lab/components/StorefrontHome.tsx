import Link from 'next/link';
import type { ReactNode } from 'react';
import ProductCard from './ProductCard';
import NewsletterForm from './NewsletterForm';
import { Price } from './client-bits';
import { CONTAINER, Notice, buttonClass } from './StateViews';
import { CountUp, FadeImage, ParallaxImage, Reveal, RevealWords, VelocityMarquee } from './motion';
import { HomeHero, RoomScroller, type Room } from './home-motion';
import { CATEGORY_LABELS, CATEGORY_PROMOS } from '../categories';
import { CATEGORY_PHOTOS, PHOTOS } from '../photos';
import { CATEGORIES, type LabItem } from '../schema';
import type { SiteKind } from '../state/site-context';
import { cx } from '../utils/format';

/**
 * The storefront home page, shared by the lab (sample data) and the live site
 * (Supabase inventory). A Server Component: it derives everything from plain
 * data and composes small Client Components for the motion and interactive
 * leaves (cards, prices, forms).
 */

type Props = {
  site: SiteKind;
  items: LabItem[];
  /** Optional banner above the hero, e.g. when live data is unavailable. */
  notice?: ReactNode;
};

const LINKS: Record<SiteKind, { shop: string; studio: string; studioLabel: string }> = {
  lab: { shop: '/lab/collection', studio: '/lab/studio', studioLabel: 'Open the lab studio' },
  store: { shop: '/shop', studio: '/dashboard', studioLabel: 'Open the studio dashboard' },
};

const MATERIALS = ['Solid oak', 'Hand-loomed wool', 'Teak', 'Bouclé', 'Brushed brass', 'Walnut', 'Washed linen', 'Thrown clay', 'Rattan'];

// Bento spans for the category grid (largest category first). The last row
// stretches so 4, 5 or 6 categories always fill the grid without gaps.
const LEAD = 'md:col-span-7 md:row-span-2 aspect-[4/5] md:aspect-auto';
const TILE_SPANS: Record<number, string[]> = {
  4: [LEAD, 'md:col-span-5 aspect-[4/3]', 'md:col-span-5 aspect-[4/3]', 'md:col-span-12 aspect-[4/3] md:aspect-[21/8]'],
  5: [LEAD, 'md:col-span-5 aspect-[4/3]', 'md:col-span-5 aspect-[4/3]', 'md:col-span-6 aspect-[4/3] md:aspect-[16/9]', 'md:col-span-6 aspect-[4/3] md:aspect-[16/9]'],
  6: [LEAD, 'md:col-span-5 aspect-[4/3]', 'md:col-span-5 aspect-[4/3]', 'md:col-span-4 aspect-[4/3]', 'md:col-span-4 aspect-[4/3]', 'md:col-span-4 aspect-[4/3]'],
};

const arrow = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export default function StorefrontHome({ site, items, notice }: Props) {
  const { shop, studio, studioLabel } = LINKS[site];
  const inStock = items.reduce((sum, { quantity_available }) => sum + quantity_available, 0);
  const countries = new Set(items.map(({ origin }) => origin.split(',').at(-1)?.trim()).filter(Boolean)).size;

  // Group once, derive everything else from it (array methods, no mutation).
  const byCategory = CATEGORIES.map((category) => {
    const inCategory = items.filter((it) => it.category === category);
    return {
      category,
      count: inCategory.length,
      from: inCategory.length ? Math.min(...inCategory.map(({ price }) => price)) : 0,
    };
  })
    .filter(({ count }) => count > 0)
    .toSorted((a, b) => b.count - a.count);

  const favourites = items.toSorted((a, b) => b.quantity_sold - a.quantity_sold).slice(0, 8);
  const quickLinks: Array<[string, string]> = [
    ...byCategory.slice(0, 3).map(({ category }): [string, string] => [CATEGORY_LABELS[category], `${shop}?category=${category}`]),
    ['In stock now', `${shop}?inStock=1`],
  ];
  const present = new Set(byCategory.map(({ category }) => category));
  const roomHref = (category: keyof typeof CATEGORY_PHOTOS) => (present.has(category) ? `${shop}?category=${category}` : shop);

  const rooms: Room[] = [
    { photo: PHOTOS.living, title: 'The living room', caption: 'Low, deep seating and a table you can put your feet on.', href: roomHref('seating'), cta: 'Shop seating' },
    { photo: PHOTOS.dining, title: 'Long dinners', caption: 'Oak tables that seat eight and chairs that stay comfortable for hours.', href: roomHref('tables'), cta: 'Shop tables' },
    { photo: PHOTOS.study, title: 'A room with a view', caption: 'Dark frames, warm walnut and a mirror to bounce the light around.', href: roomHref('tables'), cta: 'Shop the look' },
    { photo: PHOTOS.bedroom, title: 'Slow mornings', caption: 'Quiet bedrooms built around a low bed and very little else.', href: roomHref('beds'), cta: 'Shop beds' },
    { photo: PHOTOS.console, title: 'The hallway edit', caption: 'A console, a lamp and something in a vase. First impressions, sorted.', href: roomHref('storage'), cta: 'Shop storage' },
  ];

  return (
    <main>
      {/* ── Hero ─────────────────────────────────────────── */}
      <HomeHero
        photo={PHOTOS.hero}
        lines={[{ text: 'Honest design.' }, { text: 'Honest stock.', className: 'italic text-lab-peach' }]}
        eyebrow={
          <p className="inline-flex items-center gap-2.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-[12px] font-semibold tracking-wide backdrop-blur-md">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lab-teal opacity-70 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-lab-teal" />
            </span>
            {items.length > 0 ? `${inStock.toLocaleString('en-IN')} units in stock on the showroom floor` : 'The showroom floor, live'}
          </p>
        }
      >
        <SearchForm id="hero-search" action={shop} className="mt-10" />
        <div className="mt-6 flex flex-wrap items-center gap-2 text-[13px]">
          {quickLinks.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="rounded-full border border-white/25 bg-white/5 px-4 py-2 font-semibold backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-white/60 hover:bg-white/15"
            >
              {label}
            </Link>
          ))}
        </div>
      </HomeHero>

      {/* Data-source banner sits under the hero so the header can float over it. */}
      {notice}

      {/* ── Materials marquee ────────────────────────────── */}
      <section aria-label="Materials we work with" className="border-y border-lab-ink/10 bg-lab-peach py-6 text-[#102925] [--marquee-bg:rgb(var(--lab-peach))]">
        <VelocityMarquee baseVelocity={-1.6}>
          {MATERIALS.map((material) => (
            <span key={material} className="flex items-center whitespace-nowrap font-display text-[clamp(1.9rem,3.6vw,3rem)] italic leading-none">
              <span className="px-8">{material}</span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden className="opacity-60">
                <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2Z" />
              </svg>
            </span>
          ))}
        </VelocityMarquee>
      </section>

      {items.length === 0 ? (
        <section className={`${CONTAINER} pt-24`}>
          <Notice
            title="The floor is being restocked"
            action={
              <Link href={studio} className={buttonClass.primary}>
                {studioLabel}
              </Link>
            }
          >
            There are no pieces to show right now. Please check back soon.
          </Notice>
        </section>
      ) : (
        <>
          {/* ── Statement + live numbers ───────────────── */}
          <section className={cx(CONTAINER, 'grid gap-14 pt-28 sm:pt-36 lg:grid-cols-12 lg:gap-10')}>
            <div className="lg:col-span-8">
              <Reveal>
                <p className="text-[12px] font-semibold uppercase tracking-[0.24em] text-lab-rose-ink">The FurnitureOps way</p>
              </Reveal>
              <RevealWords
                onView
                lines={[{ text: 'Fewer pieces, chosen slowly.' }, { text: 'Every one counted to the last unit.', className: 'italic text-lab-muted' }]}
                className="mt-6 text-[clamp(2.6rem,5.2vw,4.6rem)] leading-[1.02]"
              />
            </div>
            <dl className="grid grid-cols-3 gap-6 self-end border-t border-lab-line pt-8 lg:col-span-4 lg:grid-cols-1 lg:gap-8 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
              {[
                ['Pieces on the floor', items.length, ''],
                ['Units in stock', inStock, ''],
                [countries > 1 ? 'Countries of origin' : 'Makers we work with', Math.max(countries, 1), ''],
              ].map(([label, value], i) => (
                <Reveal key={label as string} delay={0.1 * i}>
                  <dt className="text-[12px] font-semibold uppercase tracking-[0.18em] text-lab-muted">{label}</dt>
                  <dd className="mt-2 font-display text-[clamp(2.6rem,4vw,3.8rem)] leading-none">
                    <CountUp value={value as number} />
                  </dd>
                </Reveal>
              ))}
            </dl>
          </section>

          {/* ── Shop by room (bento) ───────────────────── */}
          <section aria-labelledby="shop-by-room" className={cx(CONTAINER, 'pt-28 sm:pt-36')}>
            <SectionHead id="shop-by-room" eyebrow="Shop by room" title="Start with the room" action={<ArrowLink href={shop}>Shop all {items.length}</ArrowLink>} />
            <ul className={cx('mt-12 grid gap-4 sm:gap-5', byCategory.length >= 4 ? 'md:grid-cols-12' : 'md:grid-cols-2')}>
              {byCategory.map(({ category, count, from }, i) => (
                <li key={category} className={TILE_SPANS[byCategory.length]?.[i] ?? 'aspect-[4/3]'}>
                  <Reveal delay={0.06 * i} y={40} blur={0} className="h-full">
                    <Link href={`${shop}?category=${category}`} className="group relative block h-full overflow-hidden rounded-[26px] text-lab-on-dark">
                      <FadeImage
                        photo={CATEGORY_PHOTOS[category]}
                        sizes={i === 0 ? '(max-width: 768px) 100vw, 58vw' : '(max-width: 768px) 100vw, 40vw'}
                        className="absolute inset-0"
                        imgClassName="transition-[transform,filter] duration-[1.4s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.07] group-hover:saturate-[1.1]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[rgb(10_26_23/0.78)] via-[rgb(10_26_23/0.08)] to-transparent transition-opacity duration-500 group-hover:opacity-90" />
                      <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                        <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-lab-on-dark/75">
                          {count} piece{count === 1 ? '' : 's'} · from <Price amount={from} />
                        </p>
                        <p className={cx('mt-2 font-display leading-none', i === 0 ? 'text-[clamp(2.6rem,4.4vw,4rem)]' : 'text-[clamp(2rem,3vw,2.6rem)]')}>
                          {CATEGORY_LABELS[category]}
                        </p>
                        <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-lab-on-dark/0 transition-all duration-500 group-hover:text-lab-on-dark/90 max-md:text-lab-on-dark/90">
                          {CATEGORY_PROMOS[category]} {arrow}
                        </p>
                      </div>
                    </Link>
                  </Reveal>
                </li>
              ))}
            </ul>
          </section>

          {/* ── Favourites ─────────────────────────────── */}
          <section aria-labelledby="favourites" className={cx(CONTAINER, 'pt-28 sm:pt-36')}>
            <SectionHead id="favourites" eyebrow="Most loved" title="Floor favourites" action={<ArrowLink href={shop}>See everything</ArrowLink>} />
            <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
              {favourites.map((item, i) => (
                <ProductCard key={item.id} item={item} index={i} />
              ))}
            </div>
          </section>
        </>
      )}

      {/* ── Rooms (pinned horizontal scroll) ─────────────── */}
      <RoomScroller
        rooms={rooms}
        heading={
          <>
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.24em] text-lab-rose-ink">Rooms, not catalogues</p>
              <h2 className="mt-3 text-[clamp(2.6rem,5vw,4.4rem)] leading-none">Picture it at home</h2>
            </div>
            <p className="hidden max-w-xs text-[15px] text-lab-muted md:block">Keep scrolling to walk through five rooms furnished from the floor.</p>
          </>
        }
      />

      {/* ── Craft story (zig-zag) ────────────────────────── */}
      <section aria-labelledby="craft" className={cx(CONTAINER, 'grid items-center gap-12 pt-28 sm:pt-36 lg:grid-cols-12 lg:gap-16')}>
        <div className="relative lg:col-span-6">
          <ParallaxImage photo={PHOTOS.workshop} sizes="(max-width: 1024px) 100vw, 50vw" className="relative aspect-[4/5] rounded-[28px]" />
          <Reveal delay={0.2} blur={0} className="absolute -bottom-8 -right-4 w-[46%] sm:-right-8 lg:-right-14">
            <ParallaxImage photo={PHOTOS.hands} sizes="(max-width: 1024px) 50vw, 24vw" strength={16} className="relative aspect-square rounded-[22px] ring-8 ring-lab-paper" />
          </Reveal>
        </div>
        <div className="lg:col-span-6 lg:pl-6">
          <Reveal>
            <p className="text-[12px] font-semibold uppercase tracking-[0.24em] text-lab-rose-ink">How we work</p>
          </Reveal>
          <RevealWords onView as="h2" lines={[{ text: 'Made by hand.' }, { text: 'Sold with care.', className: 'italic text-lab-teal-ink' }]} className="mt-5 text-[clamp(2.6rem,5vw,4.4rem)] leading-none" />
          <ol className="mt-10 space-y-0 border-t border-lab-line">
            {[
              ['rose', 'Curated, not crowded', `${items.length} pieces${countries > 1 ? ` from ${countries} countries` : ''}, each one chosen by hand.`],
              ['peach', 'Live stock', `${inStock.toLocaleString('en-IN')} units on the floor right now. Counts refresh while you browse.`],
              ['mint', 'Never double-sold', 'Every purchase reserves stock atomically, so two people can never buy the last piece.'],
              ['teal', 'Run by the showroom team', 'Staff update prices and stock from the studio in seconds.'],
            ].map(([tone, title, body], i) => (
              <li key={title} className="border-b border-lab-line">
                <Reveal delay={0.08 * i} y={20} blur={8} className="group grid grid-cols-[auto_1fr] gap-6 py-6">
                  <span
                    className={cx(
                      'flex h-11 w-11 items-center justify-center rounded-full font-display text-xl text-[#102925] transition-transform duration-500 group-hover:-rotate-12 group-hover:scale-110',
                      { rose: 'bg-lab-rose', peach: 'bg-lab-peach', mint: 'bg-lab-mint', teal: 'bg-lab-teal' }[tone],
                    )}
                  >
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-[17px] font-semibold">{title}</h3>
                    <p className="mt-1 max-w-[52ch] text-[15px] leading-relaxed text-lab-muted">{body}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
          <Reveal delay={0.2} className="mt-8">
            <Link href={studio} className="lab-link text-sm font-semibold">
              {studioLabel} →
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ── Closing band ─────────────────────────────────── */}
      <section className={cx(CONTAINER, 'pt-28 sm:pt-40')}>
        <div className="relative overflow-hidden rounded-[32px] text-lab-on-dark">
          <ParallaxImage photo={PHOTOS.console} sizes="(max-width: 1280px) 100vw, 1280px" strength={12} className="absolute inset-0" />
          <div className="absolute inset-0 bg-[linear-gradient(100deg,rgb(10_26_23/0.88),rgb(10_26_23/0.55)_55%,rgb(212_109_122/0.35))]" />
          <div className="relative grid gap-10 px-6 py-16 sm:px-14 sm:py-24 lg:grid-cols-2">
            {site === 'lab' ? (
              <Reveal>
                <p className="text-[12px] font-semibold uppercase tracking-[0.24em] text-lab-peach">FurnitureOps letters</p>
                <h2 className="mt-4 text-[clamp(2.4rem,4.6vw,4rem)] leading-[1.02]">First look at new pieces, once a month.</h2>
                <p className="mt-4 max-w-md text-[15px] text-lab-on-dark/80">No sales calendar, no noise. Just what arrived on the floor and where it came from.</p>
                <NewsletterForm />
              </Reveal>
            ) : (
              <Reveal>
                <p className="text-[12px] font-semibold uppercase tracking-[0.24em] text-lab-peach">The full floor</p>
                <h2 className="mt-4 text-[clamp(2.4rem,4.6vw,4rem)] leading-[1.02]">Looking for something specific?</h2>
                <p className="mt-4 max-w-md text-[15px] text-lab-on-dark/80">Search every piece by name or origin. Stock counts are live.</p>
                <SearchForm id="closing-search" action={shop} className="mt-8" />
              </Reveal>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

function SectionHead({ id, eyebrow, title, action }: { id: string; eyebrow: string; title: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-6">
      <div>
        <Reveal>
          <p className="text-[12px] font-semibold uppercase tracking-[0.24em] text-lab-rose-ink">{eyebrow}</p>
        </Reveal>
        <RevealWords id={id} onView lines={[{ text: title }]} className="mt-3 text-[clamp(2.6rem,5vw,4.4rem)] leading-none" />
      </div>
      {action && <Reveal delay={0.2}>{action}</Reveal>}
    </div>
  );
}

function ArrowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-3 text-sm font-semibold">
      <span className="lab-link">{children}</span>
      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-lab-ink/20 transition-all duration-300 group-hover:translate-x-1 group-hover:border-lab-ink group-hover:bg-lab-ink group-hover:text-lab-paper">
        {arrow}
      </span>
    </Link>
  );
}

/* A plain GET form: works before hydration and lands on <shop>?q=… */
function SearchForm({ id, action, className }: { id: string; action: string; className?: string }) {
  return (
    <form
      action={action}
      method="get"
      role="search"
      className={cx(
        className,
        'flex max-w-xl items-center rounded-full border border-white/25 bg-white/90 p-1.5 pl-5 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.5)] backdrop-blur-xl transition-shadow focus-within:ring-2 focus-within:ring-lab-teal',
      )}
    >
      <label htmlFor={id} className="sr-only">
        Search the collection
      </label>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#567268" strokeWidth="1.8" aria-hidden>
        <circle cx="11" cy="11" r="6.5" />
        <path d="m20 20-4-4" />
      </svg>
      <input
        id={id}
        name="q"
        type="search"
        placeholder="Search sofas, oak, Jaipur…"
        className="h-12 min-w-0 flex-1 bg-transparent px-3 text-[15px] text-[#102925] placeholder:text-[#6b7f79] focus:outline-none"
      />
      <button type="submit" className="lab-btn h-12 shrink-0 rounded-full bg-[#102925] px-7 text-sm font-semibold text-[#faf6f1]">
        Search
      </button>
    </form>
  );
}
