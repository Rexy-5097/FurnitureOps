'use client';

import Image, { type ImageLoader } from 'next/image';
import {
  animate,
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  type MotionValue,
} from 'framer-motion';
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Photo } from '../photos';
import { cx } from '../utils/format';

/**
 * Motion primitives for the storefront. Every effect is transform, opacity or
 * filter (GPU-friendly), and MotionConfig reducedMotion="user" in the shell
 * turns movement off for visitors who ask their OS for less motion.
 */

export const EASE = [0.16, 1, 0.3, 1] as const;

/* ── Scroll reveal: rises into place and pulls into focus ──────────────── */

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  blur?: number;
  amount?: number;
};

export function Reveal({ children, className, delay = 0, y = 32, blur = 12, amount = 0.25 }: RevealProps) {
  // blur={0} for anything holding a photo: animating a blur over a large image
  // repaints it every frame, which is what makes phones stutter.
  return (
    <motion.div
      className={className}
      initial={blur ? { opacity: 0, y, filter: `blur(${blur}px)` } : { opacity: 0, y }}
      whileInView={blur ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount }}
      transition={{ duration: 1.1, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/* ── Headline: each word slides up out of a mask, de-blurring as it goes ─ */

export type WordLine = { text: string; className?: string };

export function RevealWords({
  id,
  lines,
  className,
  delay = 0,
  onView = false,
  as: Tag = 'h2',
}: {
  id?: string;
  lines: WordLine[];
  className?: string;
  delay?: number;
  /** Animate when scrolled into view (default: on mount). */
  onView?: boolean;
  as?: 'h1' | 'h2' | 'p';
}) {
  let index = 0;
  const MotionTag = HEADINGS[Tag];
  // The heading owns the trigger and the words follow through variants: each
  // word starts clipped by its mask, so it can never be "in view" by itself.
  return (
    <MotionTag
      id={id}
      className={className}
      initial="hidden"
      {...(onView ? { whileInView: 'shown', viewport: { once: true, amount: 0.4 } } : { animate: 'shown' })}
    >
      {/* Screen readers get the sentence once, not word by word. */}
      <span className="sr-only">{lines.map((l) => l.text).join(' ')}</span>
      {lines.map((line) => (
        <span key={line.text} aria-hidden className={cx('block', line.className)}>
          {line.text.split(' ').map((word) => {
            const i = index++;
            return (
              <span key={`${word}-${i}`} className="inline-block overflow-hidden pb-[0.12em] align-bottom">
                <motion.span
                  className="inline-block"
                  variants={{
                    hidden: { y: '105%', opacity: 0, filter: 'blur(10px)' },
                    shown: { y: '0%', opacity: 1, filter: 'blur(0px)', transition: { duration: 1.1, ease: EASE, delay: delay + i * 0.065 } },
                  }}
                >
                  {word}
                  {' '}
                </motion.span>
              </span>
            );
          })}
        </span>
      ))}
    </MotionTag>
  );
}

const HEADINGS = { h1: motion.h1, h2: motion.h2, p: motion.p } as const;

/* ── Photos ────────────────────────────────────────────────────────────── */

/**
 * Unsplash's CDN (imgix) resizes and re-encodes on the fly, so photos are
 * requested at exactly the width next/image picks, as AVIF/WebP, straight
 * from the CDN edge, without a round trip through our image optimiser.
 */
export const unsplashLoader: ImageLoader = ({ src, width, quality }) => {
  const url = new URL(src);
  url.searchParams.set('w', String(width));
  url.searchParams.set('q', String(quality ?? 70));
  url.searchParams.set('auto', 'format');
  url.searchParams.set('fit', 'crop');
  return url.toString();
};

/** A ~1 KB, 40px-wide version of the photo, upscaled and blurred while the real one loads. */
const previewSrc = (src: string) => unsplashLoader({ src, width: 40, quality: 30 });

/**
 * Photo that starts as a tiny blurred preview and pulls into focus when the
 * full image has loaded. The fade is a CSS transition (runs on the compositor)
 * and the preview's blur is static, so nothing re-rasterises per frame.
 * `className` must include a position (relative/absolute); default relative.
 */
export function FadeImage({
  photo,
  sizes,
  priority,
  className,
  imgClassName,
}: {
  photo: Photo;
  sizes: string;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  // Once the photo has faded in, the blurred preview is removed so the page
  // isn't left compositing a hidden blur layer behind every photo.
  const [settled, setSettled] = useState(false);
  return (
    <div className={cx('overflow-hidden', className ?? 'relative')} style={{ backgroundColor: photo.tint }}>
      {!settled && (
        // eslint-disable-next-line @next/next/no-img-element -- tiny decorative preview, not worth optimising
        <img src={previewSrc(photo.src)} alt="" aria-hidden decoding="async" className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl" />
      )}
      <div
        onTransitionEnd={(e) => e.target === e.currentTarget && loaded && setSettled(true)}
        className={cx(
          'absolute inset-0 transition-[opacity,transform] duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
          loaded ? 'scale-100 opacity-100' : 'scale-[1.04] opacity-0',
        )}
      >
        <Image
          loader={unsplashLoader}
          src={photo.src}
          alt={photo.alt}
          fill
          sizes={sizes}
          priority={priority}
          onLoad={() => setLoaded(true)}
          className={cx('object-cover', imgClassName)}
        />
      </div>
    </div>
  );
}

/* ── Parallax: the photo drifts slower than the page inside its frame ──── */

/**
 * Driven by a CSS scroll-driven animation (`animation-timeline: view()`), so
 * the browser moves it on the compositor with no JavaScript per frame.
 * Browsers without support simply show the photo still.
 */
export function ParallaxImage({
  photo,
  sizes,
  className,
  strength = 10,
  priority,
}: {
  photo: Photo;
  sizes: string;
  className?: string;
  /** Travel in percent of the frame height. */
  strength?: number;
  priority?: boolean;
}) {
  return (
    <div className={cx('overflow-hidden', className ?? 'relative')} style={{ backgroundColor: photo.tint }}>
      <div className="lab-parallax absolute inset-x-0 -inset-y-[14%]" style={{ '--parallax': `${strength}%` } as CSSProperties}>
        <FadeImage photo={photo} sizes={sizes} priority={priority} className="relative h-full w-full" />
      </div>
    </div>
  );
}

/* ── Directional motion blur, driven by a velocity motion value ────────── */

/**
 * Returns an SVG filter (render it once) and a `filter` motion value for
 * `style`. The filter is only attached while the element moves fast enough
 * to need it, and its strength is quantised, so a resting element costs
 * nothing and a moving one re-rasterises only when the blur visibly changes.
 */
export function useMotionBlur(velocity: MotionValue<number>, { divisor = 260, max = 9, threshold = 0.6 } = {}) {
  const id = `mb-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const ref = useRef<SVGFEGaussianBlurElement>(null);
  const last = useRef(0);
  const amount = useTransform(velocity, (v) => Math.round(Math.min(Math.abs(v) / divisor, max) * 2) / 2);
  useMotionValueEvent(amount, 'change', (a) => {
    if (a === last.current) return;
    last.current = a;
    ref.current?.setAttribute('stdDeviation', `${a} 0`);
  });
  const style = useTransform(amount, (a) => (a >= threshold ? `url(#${id})` : 'none'));
  const filter = (
    <svg aria-hidden className="pointer-events-none absolute h-0 w-0" focusable="false">
      <filter id={id} x="-10%" y="0" width="120%" height="100%">
        <feGaussianBlur ref={ref} stdDeviation="0 0" />
      </filter>
    </svg>
  );
  return { filter, style };
}

const wrap = (min: number, max: number, v: number) => {
  const range = max - min;
  return ((((v - min) % range) + range) % range) + min;
};

/**
 * Endless marquee. It drifts on its own, speeds up and flips direction with
 * the page's scroll velocity, and smears horizontally (real motion blur)
 * while it moves fast. It stops ticking while it is off screen.
 */
export function VelocityMarquee({ children, baseVelocity = -2, className }: { children: ReactNode; baseVelocity?: number; className?: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { margin: '120px 0px' });
  const baseX = useMotionValue(0);
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smooth = useSpring(scrollVelocity, { damping: 50, stiffness: 400 });
  const factor = useTransform(smooth, [0, 1000], [0, 4], { clamp: false });
  const skewX = useTransform(smooth, [-2500, 2500], [10, -10]);
  const x = useTransform(baseX, (v) => `${wrap(-50, 0, v)}%`);
  const direction = useRef(1);
  const blur = useMotionBlur(smooth, { divisor: 220 });
  // Touch scrolling is fast and phone GPUs are small: keep the speed-up and
  // skew there, but only smear the text with motion blur on mouse/trackpad.
  const finePointer = useMediaQuery('(pointer: fine)');

  useAnimationFrame((_, delta) => {
    if (reduce || !visible) return;
    let moveBy = direction.current * baseVelocity * (Math.min(delta, 50) / 1000);
    const f = factor.get();
    if (f < 0) direction.current = -1;
    else if (f > 0) direction.current = 1;
    moveBy += direction.current * moveBy * f;
    baseX.set(baseX.get() + moveBy);
  });

  return (
    <div ref={ref} className={cx('relative overflow-hidden', className)}>
      {blur.filter}
      <motion.div className="flex w-max will-change-transform" style={reduce ? undefined : { x, skewX, filter: finePointer ? blur.style : 'none' }}>
        {[0, 1].map((copy) => (
          <div key={copy} aria-hidden={copy === 1} className="flex shrink-0 items-center">
            {children}
          </div>
        ))}
      </motion.div>
      {/* Soft edges as static overlays in the band's own colour: a CSS mask over
          moving content would be re-applied on every frame. */}
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-[10%] bg-gradient-to-r from-[var(--marquee-bg)] to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-[10%] bg-gradient-to-l from-[var(--marquee-bg)] to-transparent" />
    </div>
  );
}

/* ── Number that counts up the first time it scrolls into view ─────────── */

export function CountUp({ value, className, suffix = '' }: { value: number; className?: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.8 });
  const reduce = useReducedMotion();
  const format = (n: number) => `${Math.round(n).toLocaleString('en-IN')}${suffix}`;

  useEffect(() => {
    const node = ref.current;
    if (!node || reduce) return;
    if (!inView) {
      node.textContent = format(0);
      return;
    }
    const controls = animate(0, value, { duration: 1.8, ease: EASE, onUpdate: (n) => (node.textContent = format(n)) });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, value, reduce]);

  return (
    <span ref={ref} className={cx('tabular-nums', className)}>
      {format(value)}
    </span>
  );
}

/* ── Media query (for layouts that switch interaction model) ───────────── */

export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const update = () => setMatches(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, [query]);
  return matches;
}
