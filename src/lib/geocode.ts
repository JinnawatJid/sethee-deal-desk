export interface PlaceResult {
  id: string;
  label: string;
  lat: number;
  lon: number;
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
