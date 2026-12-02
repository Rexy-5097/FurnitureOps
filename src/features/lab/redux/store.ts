import { configureStore, createSlice, type PayloadAction, type UnknownAction } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import quoteReducer from './quoteSlice';

/**
 * Redux data flow, made visible: every dispatched action passes through every
 * reducer. This log slice records each action type it sees (except its own
 * clear action), so the page can show the flow as it happens.
 */
const MAX_LOG = 8;
const logSlice = createSlice({
  name: 'log',
  initialState: [] as Array<{ id: number; type: string }>,
  reducers: {
    clearLog: () => [],
  },
  extraReducers: (builder) => {
    builder.addMatcher(
      (action: UnknownAction) => !action.type.startsWith('log/') && !action.type.startsWith('@@'),
      (state, action: PayloadAction<unknown>) => [{ id: Date.now() + Math.random(), type: action.type }, ...state].slice(0, MAX_LOG),
    );
  },
});

export const { clearLog } = logSlice.actions;

/** One store per page visit (created inside the client component, never shared between users). */
export const makeStore = () =>
  configureStore({
    reducer: { quote: quoteReducer, log: logSlice.reducer },
  });

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];

// Typed hooks (the pattern recommended by the Redux Toolkit docs).
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
