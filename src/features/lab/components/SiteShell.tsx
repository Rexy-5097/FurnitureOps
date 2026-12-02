'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { useEffect, useState, type ReactNode } from 'react';
import { ThemeProvider, useTheme } from '../state/theme-context';
import { SiteProvider, useSite, type SiteKind } from '../state/site-context';
import { useMoodboard, selectCount, type Currency } from '../state/moodboard-store';
import { useHasHydrated } from '../hooks';
import { signOutAction } from '../actions';
import { ROLE_COPY, type Role } from '../auth';
import { CATEGORIES } from '../schema';
import { CATEGORY_LABELS } from '../categories';
import { cx } from '../utils/format';
import { CONTAINER } from './StateViews';
import SmoothScroll from './SmoothScroll';

// Code splitting / lazy loading: the drawer's JS is only fetched when opened.
const MoodboardDrawer = dynamic(() => import('./MoodboardDrawer'), { ssr: false });

/**
 * One shell for both sites. The lab sandbox and the live store share the
 * header, footer, theme and moodboard; only the copy and links differ.
 */

type NavItem = { href: string; label: string; match?: 'exact' | 'prefix' | 'never' };
type Account = { href: string; label: string; signedIn: boolean; signOut?: ReactNode };

type SiteCopy = {
  nav: NavItem[];
  utility: [ReactNode, ReactNode];
  footerColumns: Array<{ title: string; links: Array<[string, string]> }>;
  footerNote: [string, string];
};

const shopLinks = (base: string): Array<[string, string]> => [
  ...CATEGORIES.map((c): [string, string] => [CATEGORY_LABELS[c], `${base}?category=${c}`]),
  ['Shop all', base],
];

const COPY: Record<SiteKind, SiteCopy> = {
  lab: {
    nav: [
      { href: '/lab', label: 'Home', match: 'exact' },
      { href: '/lab/collection', label: 'Shop all' },
      { href: '/lab/studio', label: 'Studio' },
      { href: '/lab/bench', label: 'Hooks bench' },
      { href: '/lab/syllabus', label: 'Syllabus map' },
    ],
    utility: [
      <>
        Lab sandbox · <code className="font-mono text-[11px] font-normal opacity-80">/lab</code>
      </>,
      'Sample data. The live store is at /.',
    ],
    footerColumns: [
      { title: 'Shop', links: shopLinks('/lab/collection') },
      {
        title: 'Lab',
        links: [
          ['Studio', '/lab/studio'],
          ['Hooks bench', '/lab/bench'],
          ['State lab (Redux)', '/lab/state'],
          ['Languages (i18n)', '/lab/i18n'],
          ['Syllabus map', '/lab/syllabus'],
          ['Sign in', '/lab/sign-in'],
        ],
      },
      { title: 'Developers', links: [['Inventory API', '/api/lab/inventory'], ['Edge health', '/api/lab/health'], ['Live store', '/']] },
    ],
    footerNote: ['© 2026 FurnitureOps. Design lab for INT252 × INT257.', 'Next.js 14 · React Query · Zustand · Zod'],
  },
  store: {
    nav: [
      { href: '/', label: 'Home', match: 'exact' },
      { href: '/shop', label: 'Shop all' },
      { href: '/shop?category=seating', label: 'Seating', match: 'never' },
      { href: '/shop?category=tables', label: 'Tables', match: 'never' },
      { href: '/shop?category=lighting', label: 'Lighting', match: 'never' },
      { href: '/dashboard', label: 'Studio' },
    ],
    utility: ['Every piece tracked to the last unit', 'Live stock from the showroom floor'],
    footerColumns: [
      { title: 'Shop', links: shopLinks('/shop') },
      { title: 'Studio', links: [['Dashboard', '/dashboard'], ['Admin console', '/admin'], ['Sign in', '/login']] },
      { title: 'More', links: [['Design lab', '/lab'], ['Syllabus map', '/lab/syllabus']] },
    ],
    footerNote: ['© 2026 FurnitureOps. All rights reserved.', 'Honest furniture, honest stock.'],
  },
};

export default function SiteShell({
  site,
  labRole = 'guest',
  children,
}: {
  site: SiteKind;
  /** Lab only: mock role from the lab session cookie. */
  labRole?: Role;
  children: ReactNode;
}) {
  return (
    <SiteProvider kind={site}>
      <ThemeProvider>
        {(theme) => (
          <MotionConfig reducedMotion="user">
            <SmoothScroll />
            <div data-theme={theme} className="lab-root flex min-h-screen flex-col bg-lab-paper font-body text-lab-ink antialiased">
              <a href="#site-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-full focus:bg-lab-btn focus:px-4 focus:py-2 focus:text-lab-on-btn">
                Skip to content
              </a>
              <UtilityBar copy={COPY[site].utility} />
              <Header site={site} labRole={labRole} />
              <div id="site-main" className="flex-1">
                {children}
              </div>
              <Footer site={site} />
              <DrawerHost />
              <div className="lab-grain" aria-hidden />
            </div>
          </MotionConfig>
        )}
      </ThemeProvider>
    </SiteProvider>
  );
}

/* ── Account ─────────────────────────────────────────────── */

function useLabAccount(role: Role): Account {
  return role === 'guest'
    ? { href: '/lab/sign-in', label: 'Sign in', signedIn: false }
    : {
        href: '/lab/sign-in',
        label: `Signed in as ${ROLE_COPY[role].title}`,
        signedIn: true,
        signOut: (
          <form action={signOutAction}>
            <button type="submit" className="text-sm text-lab-muted underline underline-offset-4">
              Sign out ({ROLE_COPY[role].title})
            </button>
          </form>
        ),
      };
}

/** Reads the Supabase session in the browser; tolerates missing env vars in local dev. */
function useStoreAccount(enabled: boolean): Account {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    import('@/lib/supabase-browser')
      .then(({ createBrowserClient }) => {
        if (cancelled) return;
        const supabase = createBrowserClient();
        supabase.auth.getSession().then(({ data }) => !cancelled && setSignedIn(Boolean(data.session)));
        const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session)));
        unsubscribe = () => data.subscription.unsubscribe();
      })
      .catch(() => setSignedIn(false)); // no Supabase config: behave as signed out
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [enabled]);

  return signedIn
    ? { href: '/dashboard', label: 'Open the studio dashboard', signedIn: true }
    : { href: '/login', label: 'Sign in', signedIn: false };
}

/* ── Chrome ──────────────────────────────────────────────── */

const Icon = ({ d, size = 18 }: { d: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);

const ICONS = {
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4-4" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="10" r="3" />
      <path d="M6.5 18.5a6.5 6.5 0 0 1 11 0" />
    </>
  ),
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  spark: <path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4Z" />,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
};

const iconButton =
  'relative flex h-10 w-10 items-center justify-center rounded-full transition-[background-color,transform] duration-300 hover:bg-[rgb(127_127_127/0.14)] active:scale-95';

function UtilityBar({ copy: [left, right] }: { copy: [ReactNode, ReactNode] }) {
  return (
    <div className="relative z-50 bg-lab-forest text-lab-on-dark">
      <div className={cx(CONTAINER, 'flex h-9 items-center justify-between gap-4 text-[12px] font-semibold tracking-wide')}>
        <p className="flex min-w-0 items-center gap-2">
          <span className="text-lab-mint">
            <Icon d={ICONS.spark} size={14} />
          </span>
          <span className="truncate">{left}</span>
        </p>
        <p className="hidden shrink-0 text-lab-on-dark/75 sm:block">{right}</p>
      </div>
    </div>
  );
}

function Header({ site, labRole }: { site: SiteKind; labRole: Role }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const labAccount = useLabAccount(labRole);
  const storeAccount = useStoreAccount(site === 'store');
  const account = site === 'lab' ? labAccount : storeAccount;
  const { nav } = COPY[site];
  const home = site === 'lab' ? '/lab' : '/';
  const searchHref = site === 'lab' ? '/lab/collection?focus=search' : '/shop?focus=search';

  // Over the home hero the header is transparent; once you scroll it turns to
  // glass. Scrolling down hides it, scrolling up brings it back.
  const overlay = pathname === home;
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  useMotionValueEvent(scrollY, 'change', (y) => {
    const previous = scrollY.getPrevious() ?? 0;
    setScrolled(y > 24);
    if (y > 320 && y > previous + 2) setHidden(true);
    else if (y < previous - 2 || y <= 320) setHidden(false);
  });

  // Close the menu whenever the route changes.
  useEffect(() => setMenuOpen(false), [pathname]);

  const clear = overlay && !scrolled && !menuOpen;
  const isActive = ({ href, match = 'prefix' }: NavItem) =>
    match === 'never' ? false : match === 'exact' ? pathname === href : pathname.startsWith(href);

  return (
    <motion.header
      animate={hidden && !menuOpen ? { y: '-100%', opacity: 0 } : { y: '0%', opacity: 1 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className={cx(
        'sticky top-0 z-40 transition-[background-color,color,box-shadow] duration-500',
        clear ? 'bg-transparent text-lab-on-dark' : 'lab-glass text-lab-ink',
      )}
    >
      <div className={cx(CONTAINER, 'flex h-16 items-center gap-3 sm:h-[72px] sm:gap-6')}>
        <Link href={home} className="group shrink-0 font-brand text-[1.65rem] leading-none sm:text-[2rem]" aria-label="FurnitureOps home">
          Furniture<em className="italic text-lab-rose transition-colors duration-500 group-hover:text-lab-teal">Ops</em>
        </Link>

        <nav aria-label="Main" className="ml-4 hidden items-center gap-1 xl:flex">
          {nav.map((item) => {
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cx('relative isolate whitespace-nowrap rounded-full px-4 py-2 text-[14px] font-semibold transition-opacity', active ? '' : 'opacity-70 hover:opacity-100')}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className={cx('absolute inset-0 -z-10 rounded-full', clear ? 'bg-white/15' : 'bg-lab-ink/[0.07]')}
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                )}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center sm:gap-1">
          <Link href={searchHref} className={iconButton} aria-label="Search">
            <Icon d={ICONS.search} />
          </Link>
          <CurrencySelect />
          <button type="button" onClick={toggleTheme} className={cx(iconButton, 'hidden sm:flex')} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme}
                initial={{ rotate: -90, opacity: 0, filter: 'blur(4px)' }}
                animate={{ rotate: 0, opacity: 1, filter: 'blur(0px)' }}
                exit={{ rotate: 90, opacity: 0, filter: 'blur(4px)' }}
                transition={{ duration: 0.3 }}
                className="flex"
              >
                <Icon d={theme === 'dark' ? ICONS.sun : ICONS.moon} />
              </motion.span>
            </AnimatePresence>
          </button>
          <Link href={account.href} className={iconButton} aria-label={account.label} title={account.label}>
            <Icon d={ICONS.user} />
            {account.signedIn && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-lab-teal ring-2 ring-lab-paper" aria-hidden />}
          </Link>
          <MoodboardButton />
          <button
            type="button"
            className={cx(iconButton, 'xl:hidden')}
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            aria-label="Menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <Icon d={menuOpen ? ICONS.close : ICONS.menu} />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="site-menu"
            initial={{ height: 0, opacity: 0, filter: 'blur(8px)' }}
            animate={{ height: 'auto', opacity: 1, filter: 'blur(0px)' }}
            exit={{ height: 0, opacity: 0, filter: 'blur(8px)' }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-lab-line/70 xl:hidden"
          >
            <nav aria-label="Menu" className={cx(CONTAINER, 'grid gap-1 py-5')}>
              {nav.map((item, i) => (
                <motion.div key={item.href} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * i + 0.1 }}>
                  <Link
                    href={item.href}
                    aria-current={isActive(item) ? 'page' : undefined}
                    className={cx('block rounded-2xl px-3 py-2.5 font-display text-[1.9rem] leading-none', isActive(item) ? 'text-lab-rose-ink' : '')}
                  >
                    {item.label}
                  </Link>
                </motion.div>
              ))}
              <button type="button" onClick={toggleTheme} className="rounded-xl px-3 py-3 text-left text-base font-semibold text-lab-muted sm:hidden">
                {theme === 'dark' ? 'Light theme' : 'Dark theme'}
              </button>
              {account.signOut && <div className="px-3 pt-2">{account.signOut}</div>}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

function CurrencySelect() {
  const hydrated = useHasHydrated();
  const { priceBase } = useSite();
  const currency = useMoodboard((s) => s.currency);
  const setCurrency = useMoodboard((s) => s.setCurrency);
  return (
    <label className="hidden sm:block">
      <span className="sr-only">Display currency</span>
      <select
        value={hydrated ? currency : priceBase}
        onChange={(e) => setCurrency(e.target.value as Currency)}
        className="h-10 cursor-pointer rounded-full bg-transparent px-2 text-[13px] font-semibold text-current transition-colors hover:bg-[rgb(127_127_127/0.14)] [&>option]:text-[#102925]"
      >
        <option value="USD">$ USD</option>
        <option value="INR">₹ INR</option>
        <option value="EUR">€ EUR</option>
      </select>
    </label>
  );
}

function MoodboardButton() {
  const hydrated = useHasHydrated();
  const count = useMoodboard(selectCount);
  const setOpen = useMoodboard((s) => s.setOpen);
  const shown = hydrated ? count : 0;
  return (
    <button type="button" onClick={() => setOpen(true)} className={iconButton} aria-label={`Moodboard, ${shown} saved`}>
      <Icon d={ICONS.heart} />
      {shown > 0 && (
        <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-lab-rose px-1 text-[10px] font-bold text-[#102925]">
          {shown}
        </span>
      )}
    </button>
  );
}

function DrawerHost() {
  const isOpen = useMoodboard((s) => s.isOpen);
  return isOpen ? <MoodboardDrawer /> : null;
}

function Footer({ site }: { site: SiteKind }) {
  const { footerColumns, footerNote } = COPY[site];
  return (
    <footer className="relative mt-32 overflow-hidden bg-lab-forest text-lab-on-dark">
      <div className={cx(CONTAINER, 'grid gap-12 pb-12 pt-20 lg:grid-cols-12')}>
        <div className="lg:col-span-5">
          <p className="font-display text-[clamp(2.4rem,4vw,3.4rem)] leading-[1.02]">
            Honest furniture.
            <em className="block italic text-lab-peach">Tracked to the last unit.</em>
          </p>
          <Link
            href={site === 'lab' ? '/lab/collection' : '/shop'}
            className="mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-lab-on-dark px-6 text-sm font-semibold text-[#102925] transition-transform duration-300 hover:-translate-y-0.5"
          >
            Browse the floor
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
        </div>
        {footerColumns.map(({ title, links }) => (
          <nav key={title} aria-label={title} className="lg:col-span-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-lab-mint">{title}</p>
            <ul className="mt-5 space-y-3 text-[15px]">
              {links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="lab-link text-lab-on-dark/85 transition-colors hover:text-lab-on-dark">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      {/* Oversized wordmark in the four brand colours, cropped by the page edge. */}
      <p
        aria-hidden
        className="pointer-events-none select-none whitespace-nowrap bg-[linear-gradient(90deg,rgb(var(--lab-rose)),rgb(var(--lab-peach))_35%,rgb(var(--lab-mint))_65%,rgb(var(--lab-teal)))] bg-clip-text text-center font-display text-[18.5vw] font-medium leading-[0.8] tracking-[-0.04em] text-transparent"
      >
        FurnitureOps
      </p>

      <div className="border-t border-white/10">
        <div className={cx(CONTAINER, 'flex flex-col gap-2 py-6 text-[13px] text-lab-on-dark/65 sm:flex-row sm:justify-between')}>
          <p>{footerNote[0]}</p>
          <p>{footerNote[1]}</p>
        </div>
      </div>
    </footer>
  );
}
