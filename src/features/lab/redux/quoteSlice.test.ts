import { describe, expect, it } from 'vitest';
import { addLine, clearQuote, fetchCatalogue, removeLine, selectQuoteLines, selectTotals, setDiscount, setQuantity } from './quoteSlice';
import { makeStore } from './store';
import { SEED_ITEMS } from '../data/seed';

const items = SEED_ITEMS.slice(0, 3).map((i) => ({ ...i }));

const loadedStore = () => {
  const store = makeStore();
  store.dispatch(fetchCatalogue.fulfilled(items, 'req-1'));
  return store;
};

describe('quote slice', () => {
  it('tracks the thunk lifecycle', () => {
    const store = makeStore();
    store.dispatch(fetchCatalogue.pending('req-1'));
    expect(store.getState().quote.catalogue.status).toBe('loading');
    store.dispatch(fetchCatalogue.rejected(null, 'req-1', undefined, 'Server down'));
    expect(store.getState().quote.catalogue).toMatchObject({ status: 'failed', error: 'Server down' });
    store.dispatch(fetchCatalogue.fulfilled(items, 'req-2'));
    expect(store.getState().quote.catalogue.items).toHaveLength(3);
  });

  it('adds, changes and removes lines immutably', () => {
    const store = loadedStore();
    const before = store.getState().quote;
    store.dispatch(addLine(items[0].id));
    store.dispatch(addLine(items[0].id));
    expect(store.getState().quote.lines).toEqual({ [items[0].id]: 2 });
    expect(before.lines).toEqual({}); // previous state untouched
    store.dispatch(setQuantity({ id: items[0].id, quantity: 0 }));
    expect(store.getState().quote.lines).toEqual({});
    store.dispatch(addLine(items[1].id));
    store.dispatch(removeLine(items[1].id));
    expect(store.getState().quote.lines).toEqual({});
  });

  it('derives totals with memoised selectors', () => {
    const store = loadedStore();
    store.dispatch(addLine(items[0].id));
    store.dispatch(setQuantity({ id: items[1].id, quantity: 2 }));
    store.dispatch(setDiscount(10));
    const subtotal = items[0].price + items[1].price * 2;
    expect(selectTotals(store.getState())).toEqual({
      units: 3,
      subtotal,
      discount: Math.round(subtotal / 10),
      total: subtotal - Math.round(subtotal / 10),
    });
    // Same input state → same output reference (memoisation).
    expect(selectQuoteLines(store.getState())).toBe(selectQuoteLines(store.getState()));
    store.dispatch(clearQuote());
    expect(selectTotals(store.getState()).total).toBe(0);
  });

  it('logs every action that flows through the store', () => {
    const store = loadedStore();
    store.dispatch(addLine(items[0].id));
    expect(store.getState().log.map((e) => e.type).slice(0, 2)).toEqual(['quote/addLine', 'quote/fetchCatalogue/fulfilled']);
  });
});
