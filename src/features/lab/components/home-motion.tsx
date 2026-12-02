'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion, useReducedMotion, useScroll, useSpring, useTransform, useVelocity } from 'framer-motion';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Photo } from '../photos';
import { cx } from '../utils/format';
import { EASE, FadeImage, RevealWords, unsplashLoader, useMediaQuery, useMotionBlur, type WordLine } from './motion';
import { CONTAINER } from './StateViews';

/* ── Hero ──────────────────────────────────────────────────────────────── */

/**
 * Full-bleed hero. The photo pulls into focus on load; as you scroll away it
 * zooms, softens and darkens while the copy lifts and fades, so leaving the
 * hero feels like a camera move rather than a page scroll.
 *
 * The scroll-linked part is pure CSS (`animation-timeline: scroll()`, see
 * lab.css), so it runs on the compositor with no JavaScript per frame. The
 * "soften" is a crossfade to a pre-blurred preview rather than a live blur of
 * a full-screen photo.
 */
export function HomeHero({ photo, eyebrow, lines, children }: { photo: Photo; eyebrow: ReactNode; lines: WordLine[]; children: ReactNode }) {
  return (
    <section className="relative -mt-16 flex min-h-[100dvh] items-end overflow-hidden bg-lab-forest text-lab-on-dark sm:-mt-[72px]">
      <div className="lab-hero-media absolute inset-0" style={{ backgroundColor: photo.tint }}>
        <div className="lab-focus-pull absolute inset-0">
          <Image loader={unsplashLoader} src={photo.src} alt={photo.alt} fill priority sizes="100vw" className="object-cover" />
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny pre-blurred copy used for the scroll soften */}
        <img
          src={unsplashLoader({ src: photo.src, width: 64, quality: 40 })}
          alt=""
          aria-hidden
          decoding="async"
          className="lab-hero-soft absolute inset-0 h-full w-full scale-110 object-cover opacity-0 blur-2xl"
        />
      </div>

      {/* Legibility: a deep ink wash from the bottom-left and the top, plus a scroll-driven dimmer. */}
      <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(10_26_23/0.88),rgb(10_26_23/0.35)_45%,rgb(10_26_23/0.1)_75%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_0%_100%,rgb(10_26_23/0.55),transparent_60%)]" />
      <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-[rgb(10_26_23/0.5)] to-transparent" />
      <div className="lab-hero-shade absolute inset-0 bg-[#0a1a17] opacity-0" />

      <div className={cx(CONTAINER, 'lab-hero-copy relative pb-20 pt-40 sm:pb-28')}>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: EASE, delay: 0.2 }}
        >
          {eyebrow}
        </motion.div>
        <RevealWords as="h1" lines={lines} delay={0.3} className="mt-6 max-w-[14ch] text-[clamp(3.6rem,9vw,8.4rem)] leading-[0.92]" />
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.1, ease: EASE, delay: 0.85 }}
        >
          {children}
        </motion.div>
      </div>

      <div className="absolute bottom-8 right-6 hidden items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-lab-on-dark/80 sm:flex">
        Scroll
        <span className="relative block h-12 w-px overflow-hidden bg-white/25">
          <span className="lab-scroll-cue absolute inset-x-0 top-0 h-1/2 bg-white" />
        </span>
      </div>
    </section>
  );
}

/* ── Rooms: vertical scroll drives a horizontal gallery ────────────────── */

export type Room = { photo: Photo; title: string; caption: string; href: string; cta: string };

/**
 * On large screens the section pins and vertical scrolling slides the rooms
 * sideways; the track smears with horizontal motion blur in proportion to its
 * speed. On touch screens, or with reduced motion, it is a native swipe row.
 */
export function RoomScroller({ heading, rooms }: { heading: ReactNode; rooms: Room[] }) {
  const wide = useMediaQuery('(min-width: 1024px)');
  const reduce = useReducedMotion();
  return wide && !reduce ? <PinnedRooms heading={heading} rooms={rooms} /> : <SwipeRooms heading={heading} rooms={rooms} />;
}

function PinnedRooms({ heading, rooms }: { heading: ReactNode; rooms: Room[] }) {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [distance, setDistance] = useState(0);

  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => setDistance(Math.max(0, el.scrollWidth - window.innerWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });
  const raw = useTransform(scrollYProgress, [0, 1], [0, -distance]);
  const x = useSpring(raw, { stiffness: 70, damping: 22, mass: 0.6 });
  const velocity = useVelocity(x);
  const skewX = useTransform(velocity, [-4000, 4000], [3, -3]);
  const blur = useMotionBlur(velocity, { divisor: 140, max: 14 });
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 40 });

  return (
    <section ref={section} aria-label="Rooms" style={{ height: `${rooms.length * 75 + 60}vh` }} className="relative mt-32">
      <div className="sticky top-0 flex h-[100dvh] flex-col justify-center overflow-hidden">
        {blur.filter}
        <div className={cx(CONTAINER, 'mb-10 flex items-end justify-between gap-8')}>{heading}</div>
        <motion.div ref={track} className="flex w-max gap-8 pl-[max(2rem,calc((100vw-1280px)/2+2rem))] pr-[12vw] will-change-transform" style={{ x, skewX, filter: blur.style }}>
          {rooms.map((room, i) => (
            <RoomCard key={room.title} room={room} index={i} total={rooms.length} className="h-[62vh] w-[min(64vw,880px)]" />
          ))}
        </motion.div>
        <div className={cx(CONTAINER, 'mt-10')}>
          <div className="h-px w-full bg-lab-line">
            <motion.div className="h-px origin-left bg-lab-ink" style={{ scaleX: progress }} />
          </div>
        </div>
      </div>
    </section>
  );
}

function SwipeRooms({ heading, rooms }: { heading: ReactNode; rooms: Room[] }) {
  return (
    <section aria-label="Rooms" className="mt-28">
      <div className={cx(CONTAINER, 'mb-8')}>{heading}</div>
      <div className="lab-scroll-x flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:px-8">
        {rooms.map((room, i) => (
          <RoomCard key={room.title} room={room} index={i} total={rooms.length} className="aspect-[4/5] w-[82vw] shrink-0 snap-center sm:aspect-[4/3] sm:w-[70vw]" />
        ))}
      </div>
    </section>
  );
}

function RoomCard({ room, index, total, className }: { room: Room; index: number; total: number; className?: string }) {
  return (
    <Link href={room.href} className={cx('group relative block overflow-hidden rounded-[28px] text-lab-on-dark', className)}>
      <FadeImage
        photo={room.photo}
        sizes="(max-width: 1024px) 85vw, 64vw"
        className="absolute inset-0"
        imgClassName="transition-transform duration-[1.6s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[rgb(10_26_23/0.8)] via-[rgb(10_26_23/0.1)] to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 p-6 sm:p-10">
        <div>
          <p className="font-body text-[12px] font-semibold tabular-nums tracking-[0.2em] text-lab-on-dark/75">
            {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </p>
          <p className="mt-3 font-display text-[clamp(2.2rem,4vw,3.6rem)] leading-none">{room.title}</p>
          <p className="mt-3 max-w-sm text-[15px] text-lab-on-dark/80">{room.caption}</p>
        </div>
        <span className="hidden shrink-0 items-center gap-2 rounded-full bg-white/15 px-5 py-3 text-sm font-semibold backdrop-blur-md transition-colors duration-300 group-hover:bg-white group-hover:text-[#102925] sm:inline-flex">
          {room.cta}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
      </div>
    </Link>
  );
}
