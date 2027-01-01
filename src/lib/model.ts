import { createEmptyInspection, normalizeInspection, type FieldInspection } from "./inspection";

export type CandidateStatus = "considering" | "passed" | "unsure" | "rejected";

export type JobSourceCategory = "business" | "industrial" | "university" | "government" | "other";

export type TransitMode = "bts" | "mrt" | "arl" | "srt" | "rail" | "bus" | "other";

/** แหล่งงานที่ปักหมุดไว้ (จาก OSM หรือเพิ่มเอง) ระยะทางคำนวณสดจากพิกัดทรัพย์ */
export interface JobSourcePin {
  id: string;
  name: string;
  category: JobSourceCategory;
  latitude: number;
  longitude: number;
  source: "osm" | "manual";
  osmId?: string;
}

/** สถานีเดินทางที่ยืนยันแล้ว (จาก OSM) */
export interface TransportPin {
  id: string;
  name: string;
  mode: TransitMode;
  latitude: number;
  longitude: number;
  source: "osm";
  osmId?: string;
  network?: string;
}

export interface StatusOption {
  value: CandidateStatus;
  label: string;
  hint: string;
}

export const STATUS_OPTIONS: ReadonlyArray<StatusOption> = [
  { value: "considering", label: "กำลังพิจารณา", hint: "ยังไม่ได้สรุปตามกฎข้อ 1" },
  { value: "passed", label: "ผ่านกฎข้อ 1", hint: "มีแหล่งงานในระยะ 1–2 กม. และเดินทางสะดวก" },
  { value: "unsure", label: "ยังไม่แน่ใจ", hint: "ยังขาดข้อมูล ต้องไปตรวจเพิ่ม" },
  { value: "rejected", label: "ตัดออก", hint: "ไม่ผ่านกฎข้อ 1 หรือไม่เหมาะกับเรา" },
];

export interface Option {
  id: string;
  label: string;
}

/** ตัวเลือกแหล่งงาน (Job sources) ตามกฎทองข้อ 1 ที่คุณอ่าน */
export const JOB_SOURCE_OPTIONS: ReadonlyArray<Option> = [
  { id: "business", label: "ย่านธุรกิจ / สำนักงาน" },
  { id: "industrial", label: "นิคมอุตสาหกรรม" },
  { id: "university", label: "มหาวิทยาลัย" },
  { id: "government", label: "ศูนย์ราชการ" },
  { id: "other", label: "อื่น ๆ" },
];

/** ระบบขนส่งที่ถือว่าเดินทางสะดวกตามกฎทองข้อ 1. */
export const TRANSPORT_OPTIONS: ReadonlyArray<Option> = [
  { id: "bts", label: "BTS" },
  { id: "mrt", label: "MRT" },
  { id: "arl", label: "Airport Rail Link" },
  { id: "srt", label: "SRT Red Line" },
  { id: "other", label: "อื่น ๆ" },
];

export const TRANSIT_MODE_LABELS: Record<TransitMode, string> = {
  bts: "BTS",
  mrt: "MRT",
  arl: "Airport Rail Link",
  srt: "SRT Red Line",
  rail: "รถไฟ",
  bus: "สถานีรถโดยสาร",
  other: "สถานีเดินทาง",
};

/**
 * ทรัพย์หนึ่งรายการใน "รายการที่กำลังพิจารณา".
 * ราคา/ค่าเช่าเก็บไว้เป็นข้อเท็จจริงจากประกาศเท่านั้น ยังไม่มีการคำนวณผลตอบแทนใด ๆ.
 */
export interface Candidate {
  id: string;
  name: string;
  area: string;
  /** พิกัดของทรัพย์ (ไม่บังคับ) ใช้แสดงหมุดบนแผนที่ */
  latitude: number | null;
  longitude: number | null;
  listingUrl: string;
  /** ราคาที่ประกาศ (บาท) เป็นข้อเท็จจริงจากประกาศ ไม่ใช่ผลคำนวณ */
  price: number | null;
  /** ค่าเช่าที่ประกาศ (บาท/เดือน) เป็นข้อเท็จจริงจากประกาศ */
  rent: number | null;
  status: CandidateStatus;
  jobSources: string[];
  jobOther: string;
  /** หมุดแหล่งงานที่ยืนยันแล้ว (ไม่บังคับ) */
  jobSourcePins: JobSourcePin[];
  transport: string[];
  transportOther: string;
  /** สถานีเดินทางที่ยืนยันแล้ว (ไม่บังคับ) */
  transportPins: TransportPin[];
  /** ระยะทางโดยประมาณจากทรัพย์ถึงแหล่งงาน (กิโลเมตร) */
  distanceKm: number | null;
  /** หลักฐาน / สิ่งที่เห็น / คำถามที่ยังต้องไปหาคำตอบ */
  evidence: string;
  /** ข้อมูลเก็บหน้างานสำหรับวิเคราะห์การลงทุน */
  inspection: FieldInspection;
  createdAt: string;
  updatedAt: string;
}

export interface AppState {
  version: 1;
  candidates: Candidate[];
}

export const STORAGE_KEY = "sethee.rule1.v1";

export function nowIso(): string {
  return new Date().toISOString();
}

export function uid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `c_${Math.random().toString(36).slice(2, 12)}`;
}

export function createEmptyState(): AppState {
  return { version: 1, candidates: [] };
}

export function createCandidateDraft(): Candidate {
  const now = nowIso();
  return {
    id: uid(),
    name: "",
    area: "",
    latitude: null,
    longitude: null,
    listingUrl: "",
    price: null,
    rent: null,
    status: "considering",
    jobSources: [],
    jobOther: "",
    jobSourcePins: [],
    transport: [],
    transportOther: "",
    transportPins: [],
    distanceKm: null,
    evidence: "",
    inspection: createEmptyInspection(),
    createdAt: now,
    updatedAt: now,
  };
}

export function getStatusOption(status: CandidateStatus): StatusOption {
  return STATUS_OPTIONS.find((option) => option.value === status) ?? STATUS_OPTIONS[0];
}

/** แปลง id ที่เลือกไว้เป็นข้อความสำหรับแสดงผล รวมถึงข้อความ "อื่น ๆ" ที่ผู้ใช้ระบุ */
export function describeSelections(
  ids: readonly string[],
  options: ReadonlyArray<Option>,
  otherText: string,
): string[] {
  return options
    .filter((option) => ids.includes(option.id))
    .map((option) => (option.id === "other" && otherText.trim() ? `อื่น ๆ: ${otherText.trim()}` : option.label));
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function hasCoordinates(candidate: Pick<Candidate, "latitude" | "longitude">): boolean {
  return candidate.latitude !== null && candidate.longitude !== null;
}

export function formatBaht(value: number): string {
  return `฿${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value)}`;
}

export function formatThousands(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

export function formatKm(value: number): string {
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(value)} กม.`;
}

const JOB_SOURCE_CATEGORIES: ReadonlyArray<JobSourceCategory> = ["business", "industrial", "university", "government", "other"];

export function isJobSourceCategory(value: unknown): value is JobSourceCategory {
  return typeof value === "string" && (JOB_SOURCE_CATEGORIES as readonly string[]).includes(value);
}

const TRANSIT_MODES: ReadonlyArray<TransitMode> = ["bts", "mrt", "arl", "srt", "rail", "bus", "other"];

export function isTransitMode(value: unknown): value is TransitMode {
  return typeof value === "string" && (TRANSIT_MODES as readonly string[]).includes(value);
}

export function transitModeLabel(mode: TransitMode): string {
  return TRANSIT_MODE_LABELS[mode] ?? TRANSIT_MODE_LABELS.other;
}

/** ระยะทางเส้นตรงระหว่างสองพิกัด (กิโลเมตร) คำนวณด้วย haversine */
export function distanceKmBetween(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const earthRadiusKm = 6371.0088;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** ชื่อหมวดสำหรับแสดงผล เช่น "ย่านธุรกิจ / สำนักงาน" */
export function jobCategoryLabel(category: JobSourceCategory): string {
  return JOB_SOURCE_OPTIONS.find((option) => option.id === category)?.label ?? "อื่น ๆ";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNonNegativeNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return null;
}

function asIsoDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return Number.isNaN(Date.parse(value)) ? null : value;
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function asLatitude(value: unknown): number | null {
  const parsed = asFiniteNumber(value);
  return parsed !== null && parsed >= -90 && parsed <= 90 ? parsed : null;
}

function asLongitude(value: unknown): number | null {
  const parsed = asFiniteNumber(value);
  return parsed !== null && parsed >= -180 && parsed <= 180 ? parsed : null;
}

function asStatus(value: unknown): CandidateStatus {
  return STATUS_OPTIONS.some((option) => option.value === value) ? (value as CandidateStatus) : "considering";
}

function pickOptionIds(value: unknown, options: ReadonlyArray<Option>): string[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set(options.map((option) => option.id));
  return Array.from(new Set(value.filter((item): item is string => typeof item === "string" && allowed.has(item))));
}

function normalizeJobSourcePins(value: unknown): JobSourcePin[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const pins: JobSourcePin[] = [];
  for (const raw of value) {
    if (!isRecord(raw)) continue;
    const name = asString(raw.name).trim();
    if (!name) continue;
    const latitude = asLatitude(raw.latitude);
    const longitude = asLongitude(raw.longitude);
    if (latitude === null || longitude === null) continue;
    const id = asString(raw.id).trim() || uid();
    if (seen.has(id)) continue;
    seen.add(id);
    const osmId = asString(raw.osmId).trim();
    pins.push({
      id,
      name,
      category: isJobSourceCategory(raw.category) ? raw.category : "other",
      latitude,
      longitude,
      source: raw.source === "osm" ? "osm" : "manual",
      ...(osmId ? { osmId } : {}),
    });
  }
  return pins;
}

function normalizeTransportPins(value: unknown): TransportPin[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const pins: TransportPin[] = [];
  for (const raw of value) {
    if (!isRecord(raw)) continue;
    const name = asString(raw.name).trim();
    if (!name) continue;
    const latitude = asLatitude(raw.latitude);
    const longitude = asLongitude(raw.longitude);
    if (latitude === null || longitude === null) continue;
    const id = asString(raw.id).trim() || uid();
    if (seen.has(id)) continue;
    seen.add(id);
    const osmId = asString(raw.osmId).trim();
    const network = asString(raw.network).trim();
    pins.push({
      id,
      name,
      mode: isTransitMode(raw.mode) ? raw.mode : "other",
      latitude,
      longitude,
      source: "osm",
      ...(osmId ? { osmId } : {}),
      ...(network ? { network } : {}),
    });
  }
  return pins;
}

/** ตรวจและทำความสะอาดข้อมูลที่อ่านจาก localStorage หรือไฟล์สำรอง */
export function normalizeCandidate(raw: unknown): Candidate | null {
  if (!isRecord(raw)) return null;
  const name = asString(raw.name).trim();
  if (!name) return null;
  const now = nowIso();
  return {
    id: asString(raw.id).trim() || uid(),
    name,
    area: asString(raw.area).trim(),
    latitude: asLatitude(raw.latitude),
    longitude: asLongitude(raw.longitude),
    listingUrl: asString(raw.listingUrl).trim(),
    price: asNonNegativeNumber(raw.price),
    rent: asNonNegativeNumber(raw.rent),
    status: asStatus(raw.status),
    jobSources: pickOptionIds(raw.jobSources, JOB_SOURCE_OPTIONS),
    jobOther: asString(raw.jobOther).trim(),
    jobSourcePins: normalizeJobSourcePins(raw.jobSourcePins),
    transport: pickOptionIds(raw.transport, TRANSPORT_OPTIONS),
    transportOther: asString(raw.transportOther).trim(),
    transportPins: normalizeTransportPins(raw.transportPins),
    distanceKm: asNonNegativeNumber(raw.distanceKm),
    evidence: asString(raw.evidence),
    inspection: normalizeInspection(raw.inspection),
    createdAt: asIsoDate(raw.createdAt) ?? now,
    updatedAt: asIsoDate(raw.updatedAt) ?? now,
  };
}

export function normalizeState(raw: unknown): AppState | null {
  if (!isRecord(raw) || !Array.isArray(raw.candidates)) return null;
  const seen = new Set<string>();
  const candidates: Candidate[] = [];
  for (const item of raw.candidates) {
    const candidate = normalizeCandidate(item);
    if (!candidate || seen.has(candidate.id)) continue;
    seen.add(candidate.id);
    candidates.push(candidate);
  }
  return { version: 1, candidates };
}

export function parseStateJson(text: string): AppState | null {
  try {
    return normalizeState(JSON.parse(text));
  } catch {
    return null;
  }
}
