import { createEmptyState, normalizeState, STORAGE_KEY, type AppState } from "./model";

/** ตรวจว่าเบราว์เซอร์อนุญาตให้ใช้ localStorage หรือไม่ */
export function storageAvailable(): boolean {
  try {
    const probe = "__sethee_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export function loadState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = normalizeState(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch {
    /* ข้อมูลเสียหรือเบราว์เซอร์ไม่อนุญาต จึงเริ่มจากรายการว่าง */
  }
  return createEmptyState();
}

export function saveState(state: AppState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function serializeState(state: AppState): string {
  return JSON.stringify(state, null, 2);
}
