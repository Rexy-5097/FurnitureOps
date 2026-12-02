'use client';

import { useEffect, useRef } from 'react';
import { Provider } from 'react-redux';
import { Minus, Plus, RefreshCw, Trash2 } from 'lucide-react';
import PieceVisual from '@/features/lab/components/PieceVisual';
import { Notice, buttonClass } from '@/features/lab/components/StateViews';
import { formatPrice, cx } from '@/features/lab/utils/format';
import {
  addLine,
  clearQuote,
  fetchCatalogue,
  removeLine,
  selectCatalogue,
  selectDiscountPct,
  selectQuoteLines,
  selectTotals,
  setDiscount,
  setQuantity,
} from '@/features/lab/redux/quoteSlice';
import { clearLog, makeStore, useAppDispatch, useAppSelector, type AppStore } from '@/features/lab/redux/store';

const inr = (n: number) => formatPrice(n, 'INR', 'INR');

export default function StateLab() {
  // Created once per mount, so each visitor gets an isolated store.
  const storeRef = useRef<AppStore>();
  if (!storeRef.current) storeRef.current = makeStore();
  return (
    <Provider store={storeRef.current}>
      <QuoteBuilder />
    </Provider>
  );
}

function QuoteBuilder() {
  const dispatch = useAppDispatch();
  const catalogue = useAppSelector(selectCatalogue);

  useEffect(() => {
    if (catalogue.status === 'idle') dispatch(fetchCatalogue());
  }, [catalogue.status, dispatch]);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section aria-labelledby="catalogue" className="rounded-[24px] bg-lab-surface p-6 lg:col-span-7">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 id="catalogue" className="text-[2rem] leading-none">
              Catalogue
            </h2>
            <p className="mt-1 text-sm text-lab-muted">
              Loaded by <code>fetchCatalogue</code>, an async thunk that calls Axios.
            </p>
          </div>
          <button type="button" className={buttonClass.ghost + ' h-9 px-4 text-xs'} onClick={() => dispatch(fetchCatalogue())} disabled={catalogue.status === 'loading'}>
            <RefreshCw className={cx('h-3.5 w-3.5', catalogue.status === 'loading' && 'animate-spin')} /> Reload
          </button>
        </div>

        <div className="mt-5">
          {catalogue.status === 'loading' && catalogue.items.length === 0 ? (
            <ul className="space-y-2" aria-busy="true">
              {Array.from({ length: 6 }, (_, i) => (
                <li key={i} className="h-16 animate-pulse rounded-xl bg-lab-line/40" />
              ))}
            </ul>
          ) : catalogue.status === 'failed' ? (
            <Notice
              tone="danger"
              title="Catalogue unavailable"
              action={
                <button type="button" className={buttonClass.primary} onClick={() => dispatch(fetchCatalogue())}>
                  Try again
                </button>
              }
            >
              {catalogue.error}
            </Notice>
          ) : (
            <ul className="divide-y divide-lab-line">
              {catalogue.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 py-3">
                  <PieceVisual item={item} className="h-14 w-14 shrink-0 rounded-xl" sizes="56px" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">{item.name}</p>
                    <p className="text-xs text-lab-muted">{inr(item.price)}</p>
                  </div>
                  <button type="button" onClick={() => dispatch(addLine(item.id))} className={buttonClass.ghost + ' h-9 px-4 text-xs'} aria-label={`Add ${item.name} to quote`}>
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <div className="space-y-6 lg:col-span-5">
        <QuotePanel />
        <ActionLog />
      </div>
    </div>
  );
}

function QuotePanel() {
  const dispatch = useAppDispatch();
  const lines = useAppSelector(selectQuoteLines);
  const totals = useAppSelector(selectTotals);
  const discountPct = useAppSelector(selectDiscountPct);

  return (
    <section aria-labelledby="quote" className="rounded-[24px] bg-lab-surface p-6">
      <div className="flex items-baseline justify-between">
        <h2 id="quote" className="text-[2rem] leading-none">
          Quote
        </h2>
        {lines.length > 0 && (
          <button type="button" onClick={() => dispatch(clearQuote())} className="text-xs text-lab-muted hover:text-lab-danger">
            Clear
          </button>
        )}
      </div>

      {lines.length === 0 ? (
        <p className="mt-4 text-sm text-lab-muted">Add pieces from the catalogue to build a quote.</p>
      ) : (
        <ul className="mt-4 divide-y divide-lab-line">
          {lines.map(({ item, quantity, lineTotal }) => (
            <li key={item.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{item.name}</p>
                <p className="text-xs text-lab-muted tabular-nums">{inr(lineTotal)}</p>
              </div>
              <div className="flex items-center rounded-full border border-lab-line">
                <button type="button" className="flex h-8 w-8 items-center justify-center" aria-label={`One fewer ${item.name}`} onClick={() => dispatch(setQuantity({ id: item.id, quantity: quantity - 1 }))}>
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-7 text-center text-sm tabular-nums">{quantity}</span>
                <button type="button" className="flex h-8 w-8 items-center justify-center" aria-label={`One more ${item.name}`} onClick={() => dispatch(setQuantity({ id: item.id, quantity: quantity + 1 }))}>
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <button type="button" onClick={() => dispatch(removeLine(item.id))} className="flex h-8 w-8 items-center justify-center text-lab-muted hover:text-lab-danger" aria-label={`Remove ${item.name}`}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <label className="mt-5 flex items-center justify-between text-sm">
        Trade discount
        <select
          value={discountPct}
          onChange={(e) => dispatch(setDiscount(Number(e.target.value) as 0 | 5 | 10))}
          className="h-9 rounded-full border border-lab-line bg-transparent px-3 text-sm"
        >
          <option value={0}>None</option>
          <option value={5}>5%</option>
          <option value={10}>10%</option>
        </select>
      </label>

      <dl className="mt-4 space-y-1.5 border-t border-lab-line pt-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-lab-muted">Units</dt>
          <dd className="tabular-nums">{totals.units}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-lab-muted">Subtotal</dt>
          <dd className="tabular-nums">{inr(totals.subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-lab-muted">Discount</dt>
          <dd className="tabular-nums">−{inr(totals.discount)}</dd>
        </div>
        <div className="flex items-baseline justify-between pt-1">
          <dt className="font-semibold">Total</dt>
          <dd className="font-display text-[1.8rem] leading-none tabular-nums">{inr(totals.total)}</dd>
        </div>
      </dl>
    </section>
  );
}

function ActionLog() {
  const dispatch = useAppDispatch();
  const log = useAppSelector((s) => s.log);
  return (
    <section aria-labelledby="flow" className="rounded-[24px] bg-lab-forest p-6 text-lab-on-dark">
      <div className="flex items-baseline justify-between">
        <h2 id="flow" className="text-[1.8rem] leading-none">
          Redux data flow
        </h2>
        <button type="button" onClick={() => dispatch(clearLog())} className="text-xs opacity-70 hover:opacity-100">
          Clear
        </button>
      </div>
      <p className="mt-2 text-xs opacity-75">UI dispatches an action → reducers compute the next state → selectors re-derive totals → React re-renders.</p>
      <ol aria-live="polite" className="mt-4 space-y-1.5 font-mono text-[12px]">
        {log.length === 0 ? <li className="opacity-60">No actions yet.</li> : log.map((entry) => <li key={entry.id}>{entry.type}</li>)}
      </ol>
    </section>
  );
}
