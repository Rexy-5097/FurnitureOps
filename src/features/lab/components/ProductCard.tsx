'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { memo } from 'react';
import PieceVisual from './PieceVisual';
import { PinButton, Price } from './client-bits';
import type { LabItem } from '../schema';
import { cx, stockLabel } from '../utils/format';
import { useSite } from '../state/site-context';

/**
 * Props-driven, reusable card (INT252 Unit II). Wrapped in React.memo so the
 * grid can re-render (e.g. while typing a search) without re-rendering cards
 * whose `item` reference did not change (referential equality, Unit I).
 */

type Props = { item: LabItem; index?: number };

function ProductCard({ item, index = 0 }: Props) {
  const { productHref } = useSite();
  const soldOut = item.quantity_available === 0;
  const low = !soldOut && item.quantity_available <= 2;

  return (
    <motion.article
      className="group"
      // Transform + opacity only: cards hold photos, and animating a blur over
      // a photo re-rasterises it every frame.
      initial={{ opacity: 0, y: 36 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: (index % 4) * 0.08 }}
    >
      {/* Soft navigation: the @modal slot intercepts this and opens a quick view. */}
      <Link href={productHref(item.id)} scroll={false} className="block rounded-[22px]">
        <div className="lab-lift relative overflow-hidden rounded-[22px] transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1.5 group-hover:shadow-[0_28px_50px_-28px_rgb(var(--lab-shadow)/0.45)]">
          <PieceVisual item={item} className="aspect-[4/5] w-full" />

          <div className="absolute right-3 top-3">
            <PinButton item={item} />
          </div>

          {(soldOut || low) && (
            <span
              className={cx(
                'absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold',
                soldOut ? 'bg-lab-ink text-lab-paper' : 'bg-lab-peach text-[#102925]',
              )}
            >
              {soldOut ? 'Sold out' : stockLabel(item)}
            </span>
          )}

          {/* Slides up from the bottom edge on hover, pulling into focus. */}
          <span className="pointer-events-none absolute inset-x-3 bottom-3 flex translate-y-4 items-center justify-between rounded-full bg-lab-paper/85 px-4 py-2.5 text-[13px] font-semibold text-lab-ink opacity-0 blur-sm backdrop-blur-md transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0 group-hover:opacity-100 group-hover:blur-0">
            View piece
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
        </div>

        <div className="flex items-start justify-between gap-3 px-1 pt-4">
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold leading-snug text-lab-ink">{item.name}</h3>
            <p className="mt-0.5 truncate text-[13px] text-lab-muted">
              {[item.material, item.origin.split(',')[0]].filter(Boolean).join(' · ') || 'Made to order'}
            </p>
          </div>
          <Price amount={item.price} className="shrink-0 font-display text-[1.35rem] leading-tight tabular-nums text-lab-ink" />
        </div>
      </Link>
    </motion.article>
  );
}

export default memo(ProductCard);
