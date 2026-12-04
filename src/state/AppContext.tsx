import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type Dispatch,
  type ReactNode,
} from "react";
import type { Deal, Settings } from "../lib/types";
import { createSampleDeals, DEFAULT_SETTINGS } from "../lib/defaults";
import {
  createInitialState,
  loadState,
  saveState,
  storageAvailable,
  type AppState,
} from "../lib/storage";

type Action =
  | { type: "upsert"; deal: Deal }
  | { type: "delete"; id: string }
  | { type: "duplicate"; id: string }
  | { type: "settings"; patch: Partial<Settings> }
  | { type: "toggle"; scope: "checklist" | "plan"; id: string }
  | { type: "clearProgress" }
  | { type: "replace"; state: AppState }
  | { type: "seed" }
  | { type: "reset" };

function reducer(state: AppState, action: Action): AppState {
  const stamp = new Date().toISOString();
  switch (action.type) {
    case "upsert": {
      const exists = state.deals.some((deal) => deal.id === action.deal.id);
      const deals = exists
        ? state.deals.map((deal) => (deal.id === action.deal.id ? { ...action.deal, updatedAt: stamp } : deal))
        : [{ ...action.deal, updatedAt: stamp }, ...state.deals];
      return { ...state, deals, updatedAt: stamp };
    }
    case "delete":
      return { ...state, deals: state.deals.filter((deal) => deal.id !== action.id), updatedAt: stamp };
    case "duplicate": {
      const source = state.deals.find((deal) => deal.id === action.id);
      if (!source) return state;
      const copy: Deal = {
        ...source,
        id: `deal_${Math.random().toString(36).slice(2, 10)}`,
        name: `${source.name} (สำเนา)`,
        isSample: false,
        createdAt: stamp,
        updatedAt: stamp,
      };
      return { ...state, deals: [copy, ...state.deals], updatedAt: stamp };
    }
    case "settings":
      return { ...state, settings: { ...state.settings, ...action.patch }, updatedAt: stamp };
    case "toggle": {
      const bucket = state[action.scope];
      return {
        ...state,
        [action.scope]: { ...bucket, [action.id]: !bucket[action.id] },
        updatedAt: stamp,
      };
    }
    case "clearProgress":
      return { ...state, checklist: {}, plan: {}, updatedAt: stamp };
    case "replace":
      return action.state;
    case "seed": {
      const samples = createSampleDeals(state.settings);
      const existing = new Set(state.deals.map((deal) => deal.name));
      const additions = samples.filter((deal) => !existing.has(deal.name));
      return { ...state, deals: [...additions, ...state.deals], seeded: true, updatedAt: stamp };
    }
    case "reset":
      return { ...createInitialState(state.settings), updatedAt: stamp };
    default:
      return state;
  }
}

interface AppContextValue {
  state: AppState;
  dispatch: Dispatch<Action>;
  savedAt: Date | null;
  persistError: boolean;
  storageOk: boolean;
  getDeal: (id: string) => Deal | undefined;
  updateDeal: (deal: Deal) => void;
  deleteDeal: (id: string) => void;
  duplicateDeal: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => {
    const stored = loadState();
    if (stored) return stored;
    const initial = createInitialState(DEFAULT_SETTINGS);
    return { ...initial, deals: createSampleDeals(DEFAULT_SETTINGS), seeded: true };
  });
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [persistError, setPersistError] = useState(false);
  const storageOk = useMemo(() => storageAvailable(), []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const ok = saveState(state);
      setPersistError(!ok);
      if (ok) setSavedAt(new Date());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    if (!storageOk) {
      document.documentElement.dataset.noStorage = "true";
    }
  }, [storageOk]);

  const getDeal = useCallback((id: string) => state.deals.find((deal) => deal.id === id), [state.deals]);
  const updateDeal = useCallback((deal: Deal) => dispatch({ type: "upsert", deal }), []);
  const deleteDeal = useCallback((id: string) => dispatch({ type: "delete", id }), []);
  const duplicateDeal = useCallback((id: string) => dispatch({ type: "duplicate", id }), []);

  const value: AppContextValue = {
    state,
    dispatch,
    savedAt,
    persistError,
    storageOk,
    getDeal,
    updateDeal,
    deleteDeal,
    duplicateDeal,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
