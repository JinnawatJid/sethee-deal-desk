import { OpenLocationCode } from "open-location-code";

const olc = new OpenLocationCode();
const PLUS_CODE_PATTERN =
  /^((?:[23456789CFGHJMPQRVWX]{2,8}\+[23456789CFGHJMPQRVWX]{1,3}))(?:[\s,]+(.+))?$/i;

export interface PlaceResult {
  id: string;
  label: string;
  lat: number;
  lon: number;
}

export interface ParsedCoordinates {
  lat: number;
  lng: number;
}

function validCoordinates(lat: number, lng: number): ParsedCoordinates | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

/**
 * รับพิกัดที่ผู้ใช้คัดลอกมาจาก Google Maps:
 * - "13.744127, 100.501556"
 * - "…/@13.744127,100.501556,17z"
 * - "…!3d13.744127!4d100.501556"
 * - "…?q=13.744127,100.501556"
 * ไม่อ่าน/ไม่ขยายลิงก์ย่อ (maps.app.goo.gl) — ต้องคัดลอกพิกัดเอง
 */
export function parseCoordinateInput(raw: string): ParsedCoordinates | null {
  const text = raw.trim();
  if (!text) return null;

  // 1) วางเป็นคู่พิกัดตรง ๆ
  const pair = text.match(/^\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?$/);
  if (pair) return validCoordinates(Number(pair[1]), Number(pair[2]));

  // 2) Google Maps place pin: !3dLAT!4dLNG (แม่นกว่าค่า @ ซึ่งเป็นศูนย์กลางกล้อง)
  const place = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (place) return validCoordinates(Number(place[1]), Number(place[2]));

  // 3) URL camera centre: /@LAT,LNG,17z
  const at = text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (at) return validCoordinates(Number(at[1]), Number(at[2]));

  // 4) query parameter: ?q=LAT,LNG / ?ll=LAT,LNG / ?query=LAT,LNG
  const query = text.match(/[?&](?:q|ll|query|destination)=(-?\d+(?:\.\d+)?)(?:,|%2C|%2c)(-?\d+(?:\.\d+)?)/);
  if (query) return validCoordinates(Number(query[1]), Number(query[2]));

  return null;
}

export interface PlusCodeParts {
  /** Open Location Code ตัวพิมพ์ใหญ่ เช่น WH8J+FV หรือ 7P52WH8J+FV */
  code: string;
  /** ชื่อท้องที่ที่ Google Maps ต่อท้าย เช่น Bangkok (ใช้เป็น reference ให้ short code) */
  locality: string;
  short: boolean;
}

/** แยก Plus Code ออกจากข้อความ เช่น “WH8J+FV Bangkok” */
export function extractPlusCode(raw: string): PlusCodeParts | null {
  const match = raw.trim().match(PLUS_CODE_PATTERN);
  if (!match) return null;
  const code = match[1].toUpperCase();
  const locality = (match[2] ?? "").trim();
  try {
    if (olc.isFull(code)) return { code, locality, short: false };
    if (olc.isShort(code)) return { code, locality, short: true };
  } catch {
    return null;
  }
  return null;
}

/** ถอด Plus Code เป็นพิกัด — short code ต้องมีพิกัดอ้างอิงใกล้เคียง */
export function parsePlusCodeInput(
  raw: string,
  reference: ParsedCoordinates,
): ParsedCoordinates | null {
  const parts = extractPlusCode(raw);
  if (!parts) return null;
  try {
    const full = parts.short ? olc.recoverNearest(parts.code, reference.lat, reference.lng) : parts.code;
    if (!olc.isFull(full)) return null;
    const area = olc.decode(full);
    return validCoordinates(area.latitudeCenter, area.longitudeCenter);
  } catch {
    return null;
  }
}

/**
 * รับได้ทั้งพิกัด/ลิงก์ Google Maps หรือ Plus Code
 * - full Plus Code: ถอดได้ทันที
 * - short Plus Code ที่มีชื่อท้องที่ (เช่น “WH8J+FV Bangkok”): หาพิกัดอ้างอิงจากชื่อท้องที่ผ่าน Nominatim ก่อน
 * - ถ้าหาชื่อท้องที่ไม่ได้ ใช้ reference ที่ส่งเข้ามา (เช่น จุดกลางแผนที่/พิกัดทรัพย์)
 */
export async function resolveLocationInput(
  raw: string,
  fallbackReference: ParsedCoordinates,
  signal?: AbortSignal,
): Promise<ParsedCoordinates | null> {
  const direct = parseCoordinateInput(raw);
  if (direct) return direct;

  const parts = extractPlusCode(raw);
  if (!parts) return null;
  if (!parts.short) return parsePlusCodeInput(parts.code, fallbackReference);

  let reference = fallbackReference;
  if (parts.locality) {
    try {
      const places = await searchPlaces(parts.locality, signal);
      if (places.length > 0) reference = { lat: places[0].lat, lng: places[0].lon };
    } catch (error) {
      if ((error as { name?: string })?.name === "AbortError") throw error;
      // ใช้ reference เดิมต่อ
    }
  }
  return parsePlusCodeInput(parts.code, reference);
}

interface NominatimItem {
  place_id?: number;
  display_name?: string;
  lat?: string;
  lon?: string;
}

/**
 * ค้นหาชื่อสถานที่ด้วย OpenStreetMap Nominatim (จำกัดเฉพาะประเทศไทย)
 * ใช้เมื่อผู้ใช้กดปุ่มค้นหาเท่านั้น — ไม่ทำ autocomplete เพื่อเคารพนโยบายการใช้งาน
 * https://operations.osmfoundation.org/policies/nominatim/
 */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("q", q);
  url.searchParams.set("countrycodes", "th");
  url.searchParams.set("limit", "5");
  url.searchParams.set("accept-language", "th");

  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) {
    throw new Error(`Nominatim request failed: ${response.status}`);
  }

  const data: unknown = await response.json();
  if (!Array.isArray(data)) return [];

  const results: PlaceResult[] = [];
  for (const raw of data as NominatimItem[]) {
    if (!raw || typeof raw !== "object") continue;
    const lat = Number(raw.lat);
    const lon = Number(raw.lon);
    const label = typeof raw.display_name === "string" ? raw.display_name : "";
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !label) continue;
    results.push({ id: String(raw.place_id ?? `${lat},${lon}`), label, lat, lon });
  }
  return results;
}
