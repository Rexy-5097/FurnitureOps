import type { Metadata } from 'next';
import { Suspense } from 'react';
import ShopView from './ShopView';
import SourceNotice from '@/features/store/SourceNotice';
import { getStorefrontInventory } from '@/features/store/inventory';
import { CONTAINER, GridSkeleton } from '@/features/lab/components/StateViews';
import { ParallaxImage, Reveal, RevealWords } from '@/features/lab/components/motion';
import { PHOTOS } from '@/features/lab/photos';

export const metadata: Metadata = {
  title: 'Shop all',
  description: 'Every piece on the FurnitureOps floor, with live stock.',
};

export const dynamic = 'force-dynamic';

/**
 * Server-rendered first paint (good for SEO and slow phones), then the client
 * takes over: React Query re-syncs stock in the background.
 */
export default async function ShopPage() {
  const { items, source } = await getStorefrontInventory();

  return (
    <>
      <SourceNotice source={source} />
      <main className={`${CONTAINER} pt-6`}>
        <header className="relative overflow-hidden rounded-[32px] text-lab-on-dark">
          <ParallaxImage photo={PHOTOS.dining} sizes="(max-width: 1280px) 100vw, 1280px" priority strength={14} className="absolute inset-0" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(10_26_23/0.82),rgb(10_26_23/0.35)_60%,transparent)]" />
          <div className="relative max-w-2xl px-6 py-16 sm:px-12 sm:py-24">
            <Reveal>
              <p className="text-[12px] font-semibold uppercase tracking-[0.24em] text-lab-peach">The collection</p>
            </Reveal>
            <RevealWords as="h1" lines={[{ text: 'Everything on' }, { text: 'the floor', className: 'italic text-lab-peach' }]} className="mt-4 text-[clamp(3rem,6.4vw,5.6rem)] leading-[0.95]" />
            <Reveal delay={0.4}>
              <p className="mt-5 max-w-md text-[15px] text-lab-on-dark/80">Search, filter and sort every piece. Stock counts refresh while you browse.</p>
            </Reveal>
          </div>
        </header>
        {/* useSearchParams() needs a Suspense boundary in the App Router. */}
        <Suspense fallback={<div className="mt-14"><GridSkeleton /></div>}>
          <ShopView initialItems={items} live={source === 'live'} />
        </Suspense>
      </main>
    </>
  );
}
