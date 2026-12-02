import type { ReactNode } from 'react';

/** Reusable loading / error / empty states (INT252 Unit V, INT257 Unit I). */

export function GridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading pieces">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="animate-pulse" style={{ animationDelay: `${i * 120}ms` }}>
          <div className="aspect-[4/5] rounded-[22px] bg-lab-line/60" />
          <div className="mt-4 h-4 w-2/3 rounded-full bg-lab-line/60" />
          <div className="mt-2 h-3 w-1/3 rounded-full bg-lab-line/60" />
        </div>
      ))}
    </div>
  );
}

export function Notice({
  tone = 'neutral',
  title,
  children,
  action,
}: {
  tone?: 'neutral' | 'danger';
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={
        'flex flex-col items-center rounded-[28px] border px-6 py-20 text-center ' +
        (tone === 'danger' ? 'border-lab-danger/30 bg-lab-danger/5' : 'border-lab-line bg-[radial-gradient(80%_60%_at_50%_0%,rgb(var(--lab-mint)/0.35),transparent_70%)] bg-lab-surface')
      }
    >
      <p className="font-display text-[2.2rem] leading-none text-lab-ink">{title}</p>
      {children && <div className="mt-2 max-w-md text-sm leading-relaxed text-lab-muted">{children}</div>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export const buttonClass = {
  primary:
    'lab-btn inline-flex h-12 items-center justify-center gap-2 rounded-full bg-lab-btn px-7 text-sm font-semibold text-lab-on-btn disabled:pointer-events-none disabled:opacity-40',
  ghost:
    'inline-flex h-12 items-center justify-center gap-2 rounded-full border border-lab-line bg-lab-surface px-7 text-sm font-semibold text-lab-ink transition-all duration-300 hover:border-lab-ink hover:bg-lab-ink/[0.03] active:scale-[0.98] disabled:opacity-40',
  danger:
    'inline-flex h-9 items-center justify-center rounded-full px-4 text-xs font-medium text-lab-danger transition-colors hover:bg-lab-danger/10 disabled:opacity-40',
};

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-[12px] font-semibold uppercase tracking-[0.24em] text-lab-rose-ink">{children}</p>;
}

/** Page-width wrapper shared by the shell and every lab page. */
export const CONTAINER = 'mx-auto w-full max-w-[1280px] px-4 sm:px-8';
