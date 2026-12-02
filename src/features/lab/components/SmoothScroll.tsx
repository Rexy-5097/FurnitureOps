'use client';

import Lenis from 'lenis';
import { cancelFrame, frame, type FrameData } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

// Data-heavy studio screens keep plain native scrolling.
const NATIVE_ONLY = /^\/(dashboard|admin)(\/|$)|^\/lab\/(studio|bench|state)(\/|$)/;

/**
 * Inertia scrolling for mouse wheels and trackpads on the storefront (Lenis).
 * Touch screens keep the platform's own momentum scrolling, and Lenis turns
 * smoothing off for visitors who prefer reduced motion.
 *
 * Lenis is stepped from Framer Motion's frame loop, so the scroll position and
 * every scroll-linked effect update in the same animation frame.
 */
export default function SmoothScroll() {
  const pathname = usePathname();
  const enabled = !NATIVE_ONLY.test(pathname);

  useEffect(() => {
    if (!enabled || !window.matchMedia('(pointer: fine)').matches) return;

    const lenis = new Lenis({
      lerp: 0.12,
      wheelMultiplier: 0.95,
      anchors: true,
      allowNestedScroll: true, // modals, drawers and other scroll areas scroll themselves
      stopInertiaOnNavigate: true,
      // While a dialog has locked the page, let the wheel through untouched.
      virtualScroll: () => document.body.style.overflow !== 'hidden',
    });

    const step = ({ timestamp }: FrameData) => lenis.raf(timestamp);
    frame.update(step, true);
    return () => {
      cancelFrame(step);
      lenis.destroy();
    };
  }, [enabled]);

  return null;
}
