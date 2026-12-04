import type { Deal, Settings } from "./types";
import { createDefaultDeal, DEFAULT_SETTINGS } from "./defaults";

export interface AppState {
  version: 1;
  deals: Deal[];
  settings: Settings;
  checklist: Record<string, boolean>;
  plan: Record<string, boolean>;
  seeded: boolean;
  updatedAt: string;
}

const STORAGE_KEY = "sethee.state.v1";

function memoryFallback(): Storage | null {
  try {
    const probe = "__sethee_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

let memoryStore: Record<string, string> = {};
const memoryStorage: Storage = {
  get length() {
    return Object.keys(memoryStore).length;
  },
  clear() {
    memoryStore = {};
  },
  getItem(key) {
    return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null;
  },
  key(index) {
    return Object.keys(memoryStore)[index] ?? null;
  },
  removeItem(key) {
    delete memoryStore[key];
  },
  setItem(key, value) {
    memoryStore[key] = String(value);
  },
};

export const storageAvailable = (): boolean => memoryFallback() !== null;

function getStorage(): Storage {
  return memoryFallback() ?? memoryStorage;
}

function normalizeDeal(raw: unknown): Deal | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Partial<Deal>;
  const base = createDefaultDeal(DEFAULT_SETTINGS);
  const merged: Deal = {
    ...base,
    ...candidate,
    id: typeof candidate.id === "string" && candidate.id ? candidate.id : base.id,
    createdAt: typeof candidate.createdAt === "string" ? candidate.createdAt : base.createdAt,
    updatedAt: typeof candidate.updatedAt === "string" ? candidate.updatedAt : base.updatedAt,
  };
  for (const key of Object.keys(base) as Array<keyof Deal>) {
    const value = merged[key];
    const fallback = base[key];
    if (typeof fallback === "number" && !Number.isFinite(value as number)) {
      (merged as unknown as Record<string, unknown>)[key] = fallback;
    }
  }
  if (!["condo", "house", "townhouse", "other"].includes(merged.propertyType)) merged.propertyType = "condo";
  if (!["standard", "actual"].includes(merged.taxMethod)) merged.taxMethod = "standard";
  return merged;
}

export function createInitialState(settings: Settings = DEFAULT_SETTINGS): AppState {
  return {
    version: 1,
    deals: [],
    settings,
    checklist: {},
    plan: {},
    seeded: false,
    updatedAt: new Date().toISOString(),
  };
}

export function loadState(): AppState | null {
  try {
    const raw = getStorage().getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !Array.isArray(parsed.deals)) return null;
    return {
      version: 1,
      deals: parsed.deals.map(normalizeDeal).filter((deal): deal is Deal => deal !== null),
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      checklist: parsed.checklist && typeof parsed.checklist === "object" ? parsed.checklist : {},
      plan: parsed.plan && typeof parsed.plan === "object" ? parsed.plan : {},
      seeded: Boolean(parsed.seeded),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveState(state: AppState): boolean {
  try {
    getStorage().setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearState(): void {
  try {
    getStorage().removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function serializeState(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImportedState(text: string): AppState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("ไฟล์ไม่ใช่ JSON ที่ถูกต้อง");
  }
  if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as AppState).deals)) {
    throw new Error("ไฟล์สำรองไม่มีข้อมูลดีลที่ถูกต้อง");
  }
  const source = parsed as Partial<AppState>;
  const deals = source.deals!.map(normalizeDeal).filter((deal): deal is Deal => deal !== null);
  return {
    version: 1,
    deals,
    settings: { ...DEFAULT_SETTINGS, ...(source.settings ?? {}) },
    checklist: source.checklist && typeof source.checklist === "object" ? source.checklist : {},
    plan: source.plan && typeof source.plan === "object" ? source.plan : {},
    seeded: Boolean(source.seeded),
    updatedAt: new Date().toISOString(),
  };
}
