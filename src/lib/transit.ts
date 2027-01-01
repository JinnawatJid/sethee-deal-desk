import { distanceKmBetween, type TransitMode } from "./model";

export interface TransitSuggestion {
  osmId: string;
  name: string;
  mode: TransitMode;
  network: string;
  operator: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
}

interface OverpassElement {
  type?: unknown;
  id?: unknown;
  lat?: unknown;
  lon?: unknown;
  center?: { lat?: unknown; lon?: unknown } | null;
  tags?: Record<string, unknown> | null;
}

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

export const TRANSIT_RADIUS_METERS = 2000;
export const MAX_TRANSIT_SUGGESTIONS = 25;

const FILTERS = [
  'nwr["name"]["railway"~"^(station|halt)$"]',
  'nwr["name"]["public_transport"="station"]',
  'nwr["name"]["amenity"="bus_station"]',
];

/** สร้าง Overpass QL สำหรับสถานีเดินทางรอบทรัพย์ ใช้เฉพาะตัวเลขพิกัดจาก state */
export function buildTransitQuery(lat: number, lng: number, radiusMeters = TRANSIT_RADIUS_METERS): string {
  const around = `(around:${Math.round(radiusMeters)},${lat},${lng})`;
  const union = FILTERS.map((filter) => `${filter}${around};`).join("");
  return `[out:json][timeout:25];(${union});out center tags 200;`;
}

function tagText(tags: Record<string, unknown>, key: string): string {
  const value = tags[key];
  return typeof value === "string" ? value.trim() : "";
}

/** จับคู่แท็ก OSM กับประเภทการเดินทางที่เรารู้จัก (ถ้าไม่แน่ใจคืน other) */
export function classifyTransitMode(tags: Record<string, unknown> | null | undefined): TransitMode {
  if (!tags) return "other";
  const railway = tagText(tags, "railway");
  const amenity = tagText(tags, "amenity");
  if (amenity === "bus_station") return "bus";

  const haystack = [
    tagText(tags, "name"),
    tagText(tags, "name:en"),
    tagText(tags, "network"),
    tagText(tags, "operator"),
    tagText(tags, "line"),
    tagText(tags, "route"),
  ]
    .join(" ")
    .toLowerCase();

  if (haystack.includes("bts") || haystack.includes("ระบบขนส่งมวลชนกรุงเทพ")) return "bts";
  if (
    haystack.includes("mrt") ||
    haystack.includes("รถไฟฟ้ามหานคร") ||
    haystack.includes("ทางด่วนและรถไฟฟ้ากรุงเทพ")
  ) {
    return "mrt";
  }
  if (
    haystack.includes("airport rail link") ||
    haystack.includes("แอร์พอร์ตเรลลิงก์") ||
    haystack.includes("แอร์พอร์ต เรล ลิงก์")
  ) {
    return "arl";
  }
  if (
    haystack.includes("สายสีแดง") ||
    haystack.includes("srt red") ||
    haystack.includes("srt dark red") ||
    haystack.includes("srt light red") ||
    haystack.includes("srtet") ||
    haystack.includes("dark red line") ||
    haystack.includes("light red line")
  ) {
    return "srt";
  }
  if (railway === "station" || railway === "halt") return "rail";
  return "other";
}

/** แปลงผลลัพธ์ Overpass เป็นสถานีเดินทาง เรียงตามระยะทาง และตัดรายการซ้ำ */
export function parseTransitResponse(data: unknown, propertyLat: number, propertyLng: number): TransitSuggestion[] {
  if (!data || typeof data !== "object") return [];
  const elements = (data as { elements?: unknown }).elements;
  if (!Array.isArray(elements)) return [];

  const seen = new Set<string>();
  const items: TransitSuggestion[] = [];

  for (const raw of elements as OverpassElement[]) {
    if (!raw || typeof raw !== "object") continue;
    const tags = raw.tags && typeof raw.tags === "object" ? raw.tags : null;
    if (!tags) continue;

    const railway = tagText(tags, "railway");
    const publicTransport = tagText(tags, "public_transport");
    const amenity = tagText(tags, "amenity");
    const isTransit =
      railway === "station" ||
      railway === "halt" ||
      publicTransport === "station" ||
      amenity === "bus_station";
    if (!isTransit) continue;

    const name = tagText(tags, "name:th") || tagText(tags, "name") || tagText(tags, "name:en");
    if (!name) continue;

    const lat = typeof raw.lat === "number" ? raw.lat : raw.center?.lat;
    const lon = typeof raw.lon === "number" ? raw.lon : raw.center?.lon;
    if (typeof lat !== "number" || typeof lon !== "number" || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) continue;

    const type = typeof raw.type === "string" ? raw.type : "node";
    const osmId = `${type}/${typeof raw.id === "number" || typeof raw.id === "string" ? raw.id : `${lat},${lon}`}`;
    if (seen.has(osmId)) continue;
    seen.add(osmId);

    items.push({
      osmId,
      name,
      mode: classifyTransitMode(tags),
      network: tagText(tags, "network"),
      operator: tagText(tags, "operator"),
      latitude: lat,
      longitude: lon,
      distanceKm: distanceKmBetween(propertyLat, propertyLng, lat, lon),
    });
  }

  items.sort((a, b) => a.distanceKm - b.distanceKm);
  return items.slice(0, MAX_TRANSIT_SUGGESTIONS);
}

const cache = new Map<string, { at: number; items: TransitSuggestion[] }>();
const CACHE_TTL_MS = 10 * 60 * 1000;

/**
 * ค้นหาสถานีเดินทางรอบทรัพย์จาก OpenStreetMap (Overpass)
 * เรียกเมื่อกดปุ่มเท่านั้น และ cache ผลต่อพิกัด 10 นาที
 */
export async function suggestTransitStations(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<TransitSuggestion[]> {
  const key = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.items;

  const query = buildTransitQuery(latitude, longitude);
  let lastError: unknown = null;

  for (const endpoint of ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          Accept: "application/json",
        },
        body: `data=${encodeURIComponent(query)}`,
        signal,
      });
      if (!response.ok) throw new Error(`Overpass ${response.status}`);
      const data: unknown = await response.json();
      const items = parseTransitResponse(data, latitude, longitude);
      cache.set(key, { at: Date.now(), items });
      return items;
    } catch (error) {
      if ((error as { name?: string })?.name === "AbortError") throw error;
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Overpass transit request failed");
}
