import { createAsyncThunk, createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { LabItem } from '../schema';
import { labApi } from './api';

/**
 * Redux Toolkit slice architecture (INT252 Unit VI): state, reducers that
 * "mutate" a draft (Immer turns this into immutable updates), an async thunk
 * for server data, and memoised selectors that derive totals.
 */

type Status = 'idle' | 'loading' | 'succeeded' | 'failed';

export type QuoteState = {
  catalogue: { items: LabItem[]; status: Status; error: string | null };
  lines: Record<string, number>; // piece id → quantity
  discountPct: 0 | 5 | 10;
};

const initialState: QuoteState = {
  catalogue: { items: [], status: 'idle', error: null },
  lines: {},
  discountPct: 0,
};

/**
 * Async logic: fetch the catalogue with Axios; RTK dispatches pending/fulfilled/rejected.
 * `condition` skips the request while one is already in flight, which also
 * absorbs React Strict Mode's double effect run in development.
 */
export const fetchCatalogue = createAsyncThunk<LabItem[], void, { rejectValue: string; state: { quote: QuoteState } }>(
  'quote/fetchCatalogue',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await labApi.get<{ items: LabItem[] }>('/inventory', { params: { sort: 'name' } });
      return data.items;
    } catch (error) {
      return rejectWithValue((error as Error).message);
    }
  },
  { condition: (_, { getState }) => getState().quote.catalogue.status !== 'loading' },
);

const quoteSlice = createSlice({
  name: 'quote',
  initialState,
  reducers: {
    addLine(state, action: PayloadAction<string>) {
      state.lines[action.payload] = (state.lines[action.payload] ?? 0) + 1;
    },
    setQuantity(state, action: PayloadAction<{ id: string; quantity: number }>) {
      const { id, quantity } = action.payload;
      if (quantity <= 0) delete state.lines[id];
      else state.lines[id] = Math.min(quantity, 99);
    },
    removeLine(state, action: PayloadAction<string>) {
      delete state.lines[action.payload];
    },
    setDiscount(state, action: PayloadAction<QuoteState['discountPct']>) {
      state.discountPct = action.payload;
    },
    clearQuote(state) {
      state.lines = {};
      state.discountPct = 0;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCatalogue.pending, (state) => {
        state.catalogue.status = 'loading';
        state.catalogue.error = null;
      })
      .addCase(fetchCatalogue.fulfilled, (state, action) => {
        state.catalogue.status = 'succeeded';
        state.catalogue.items = action.payload;
      })
      .addCase(fetchCatalogue.rejected, (state, action) => {
        state.catalogue.status = 'failed';
        state.catalogue.error = action.payload ?? action.error.message ?? 'Could not load the catalogue';
      });
  },
});

export const { addLine, setQuantity, removeLine, setDiscount, clearQuote } = quoteSlice.actions;
export default quoteSlice.reducer;

/* ── Selectors ──────────────────────────────────────────────── */

type WithQuote = { quote: QuoteState };

export const selectCatalogue = (s: WithQuote) => s.quote.catalogue;
export const selectDiscountPct = (s: WithQuote) => s.quote.discountPct;
const selectLinesMap = (s: WithQuote) => s.quote.lines;
const selectItems = (s: WithQuote) => s.quote.catalogue.items;

/** Memoised: recomputed only when lines or the catalogue change. */
export const selectQuoteLines = createSelector([selectLinesMap, selectItems], (lines, items) =>
  items
    .filter((item) => lines[item.id])
    .map((item) => ({ item, quantity: lines[item.id], lineTotal: item.price * lines[item.id] })),
);

export const selectTotals = createSelector([selectQuoteLines, selectDiscountPct], (lines, discountPct) => {
  const subtotal = lines.reduce((sum, { lineTotal }) => sum + lineTotal, 0);
  const discount = Math.round((subtotal * discountPct) / 100);
  return { units: lines.reduce((n, { quantity }) => n + quantity, 0), subtotal, discount, total: subtotal - discount };
});
