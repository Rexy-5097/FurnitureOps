import PieceVisual from './PieceVisual';
import { Reveal, RevealWords } from './motion';
import { PinButton, Price } from './client-bits';
import type { LabItem } from '../schema';
import { cx, formatDate, stockLabel, titleCase } from '../utils/format';

/**
 * Shared by the full detail page and the intercepted quick-view modal
 * (component composition: same content, two different containers).
 */
export default function PieceDetail({
  item,
  compact = false,
  fullPageHref,
}: {
  item: LabItem;
  compact?: boolean;
  /** Shown in the quick-view modal as a link to the full page. */
  fullPageHref?: string;
}) {
  const soldOut = item.quantity_available === 0;
  // Live inventory has no material column yet, so empty specs are skipped.
  const specs = (
    [
      ['Category', titleCase(item.category)],
      ['Material', item.material],
      ['Origin', item.origin],
      ['Availability', stockLabel(item)],
      ['Sold to date', `${item.quantity_sold} units`],
      ['Listed', formatDate(item.created_at)],
    ] as Array<[string, string]>
  ).filter(([, value]) => Boolean(value));

  return (
    <div className={cx('grid gap-10', compact ? 'md:grid-cols-2' : 'lg:grid-cols-12 lg:gap-16')}>
      <Reveal y={24} blur={0} className={cx(!compact && 'lg:col-span-7')}>
        <div className={cx(!compact && 'lg:sticky lg:top-24')}>
          <PieceVisual
            item={item}
            priority
            sizes="(max-width: 1024px) 100vw, 55vw"
            className={cx('lab-lift w-full rounded-[28px]', compact ? 'aspect-square' : 'aspect-[4/5]')}
          />
        </div>
      </Reveal>

      <div className={cx('flex flex-col', !compact && 'lg:col-span-5 lg:pt-6')}>
        {item.origin && (
          <Reveal y={12} blur={6}>
            <p className="text-[12px] font-semibold uppercase tracking-[0.24em] text-lab-rose-ink">{item.origin}</p>
          </Reveal>
        )}
        <RevealWords
          as="h1"
          lines={[{ text: item.name }]}
          delay={0.1}
          className={cx('mt-4 font-display leading-[0.95]', compact ? 'text-[2.8rem]' : 'text-[clamp(3rem,5vw,4.6rem)]')}
        />
        <Reveal delay={0.35} y={14} blur={8}>
          <Price amount={item.price} className="mt-6 block font-display text-[2.6rem] leading-none tabular-nums" />
          {item.description && <p className="mt-6 max-w-prose text-[16px] leading-relaxed text-lab-muted">{item.description}</p>}
        </Reveal>

        <Reveal delay={0.45} y={14} blur={8} className="mt-8 flex flex-wrap gap-3">
          <PinButton item={item} variant="button" />
          <span
            className={cx(
              'inline-flex h-12 items-center rounded-full px-5 text-sm',
              soldOut ? 'bg-lab-danger/10 text-lab-danger' : 'bg-lab-mint/40 font-semibold text-lab-teal-ink',
            )}
          >
            {stockLabel(item)}
          </span>
        </Reveal>

        <Reveal delay={0.55} y={14} blur={8}>
          <dl className="mt-10 divide-y divide-lab-line border-y border-lab-line text-sm">
            {specs.map(([term, value]) => (
              <div key={term} className="flex justify-between gap-6 py-3.5">
                <dt className="text-lab-muted">{term}</dt>
                <dd className="text-right font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </Reveal>

        {compact && fullPageHref && (
          // A plain <a> does a hard navigation, which bypasses the intercepting route.
          <a href={fullPageHref} className="mt-8 text-sm underline underline-offset-4">
            Open full page →
          </a>
        )}
      </div>
    </div>
  );
}
