import { distanceKmBetween, type JobSourceCategory } from "./model";

export interface SuggestedJobSource {
  osmId: string;
  name: string;
  category: JobSourceCategory;
  latitude: number;
  longitude: number;
  distanceKm: number;
  /** ค่าแท็ก OSM ที่ใช้จัดประเภท เช่น company, university, commercial */
  kind: string;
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

export const OVERPASS_RADIUS_METERS = 2000;
export const MAX_SUGGESTIONS_PER_CATEGORY = 20;

const FILTERS = [
  'nwr["name"]["amenity"~"^(university|college)$"]',
  'nwr["name"]["office"]',
  'nwr["name"]["building"="office"]',
  'nwr["name"]["landuse"="commercial"]',
  'nwr["name"]["landuse"="industrial"]',
  'nwr["name"]["building"="industrial"]',
  'nwr["name"]["man_made"="works"]',
  'nwr["name"]["amenity"="townhall"]',
];

/** สร้าง Overpass QL — ใช้ตัวเลขพิกัดจาก state เท่านั้น ไม่มีข้อความผู้ใช้ต่อเข้า query */
export function buildOverpassQuery(lat: number, lng: number, radiusMeters = OVERPASS_RADIUS_METERS): string {
  const around = `(around:${Math.round(radiusMeters)},${lat},${lng})`;
  const union = FILTERS.map((filter) => `${filter}${around};`).join("");
  return `[out:json][timeout:25];(${union});out center tags 300;`;
}

/** แปลงแท็ก OSM เป็นหมวดแหล่งงานตามกฎทองข้อ 1 (คืน null ถ้าไม่ใช่หมวดที่ค้นหา) */
export function classifyJobSource(tags: Record<string, unknown> | null | undefined): JobSourceCategory | null {
  if (!tags) return null;
  const amenity = typeof tags.amenity === "string" ? tags.amenity : "";
  const office = typeof tags.office === "string" ? tags.office : "";
  const landuse = typeof tags.landuse === "string" ? tags.landuse : "";
  const building = typeof tags.building === "string" ? tags.building : "";
  const manMade = typeof tags.man_made === "string" ? tags.man_made : "";
  const industrial = typeof tags.industrial === "string" ? tags.industrial : "";

  if (amenity === "university" || amenity === "college") return "university";
  if (office === "government" || amenity === "townhall") return "government";
  if (landuse === "industrial" || building === "industrial" || manMade === "works" || industrial) return "industrial";
  if (office || building === "office" || landuse === "commercial") return "business";
  return null;
}

function tagText(tags: Record<string, unknown>, key: string): string {
  const value = tags[key];
  return typeof value === "string" ? value.trim() : "";
}

/** แปลงผลลัพธ์ Overpass เป็นรายการแหล่งงานที่เรียงตามระยะทาง (จำกัดต่อประเภท) */
export function parseOverpassResponse(data: unknown, propertyLat: number, propertyLng: number): SuggestedJobSource[] {
  if (!data || typeof data !== "object") return [];
  const elements = (data as { elements?: unknown }).elements;
  if (!Array.isArray(elements)) return [];

  const seen = new Set<string>();
  const items: SuggestedJobSource[] = [];

  for (const raw of elements as OverpassElement[]) {
    if (!raw || typeof raw !== "object") continue;
    const tags = raw.tags && typeof raw.tags === "object" ? raw.tags : null;
    const category = classifyJobSource(tags);
    if (!category || !tags) continue;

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
      category,
      latitude: lat,
      longitude: lon,
      distanceKm: distanceKmBetween(propertyLat, propertyLng, lat, lon),
      kind: String(tags.office ?? tags.amenity ?? tags.landuse ?? tags.building ?? tags.man_made ?? ""),
    });
  }

  items.sort((a, b) => a.distanceKm - b.distanceKm);
  const perCategory: Record<string, number> = {};
  return items.filter((item) => {
    perCategory[item.category] = (perCategory[item.category] ?? 0) + 1;
    return perCategory[item.category] <= MAX_SUGGESTIONS_PER_CATEGORY;
  });
}

const cache = new Map<string, { at: number; items: SuggestedJobSource[] }>();
const CACHE_TTL_MS = 10 * 60 * 1000;

/**
 * ค้นหาแหล่งงานรอบทรัพย์จาก OpenStreetMap ผ่าน Overpass API (ไม่ต้องใช้ API key)
 * เรียกเมื่อผู้ใช้กดปุ่มเท่านั้น และ cache ผลลัพธ์ต่อพิกัด 10 นาที
 */
export async function suggestJobSources(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<SuggestedJobSource[]> {
  const key = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.items;

  const query = buildOverpassQuery(latitude, longitude);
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
      const items = parseOverpassResponse(data, latitude, longitude);
      cache.set(key, { at: Date.now(), items });
      return items;
    } catch (error) {
      if ((error as { name?: string })?.name === "AbortError") throw error;
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Overpass request failed");
}
