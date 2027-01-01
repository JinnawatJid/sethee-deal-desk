import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Icon } from "./Icon";
import {
  classifyLocationSearchInput,
  resolveLocationInput,
  resolvePlusCodeSearch,
  searchPlaces,
  type PlaceResult,
} from "../lib/geocode";
import type { SuggestedJobSource } from "../lib/overpass";
import {
  distanceKmBetween,
  formatKm,
  jobCategoryLabel,
  transitModeLabel,
  type JobSourcePin,
  type TransportPin,
} from "../lib/model";
import type { TransitSuggestion } from "../lib/transit";
import {
  addRadiusRings,
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  JOB_SOURCE_COLORS,
  pickerPinIcon,
  roundCoord,
  transitPinIcon,
} from "../lib/map";

function shortTransitNetwork(network: string): string {
  return network.split(";")[0].trim();
}

/**
 * ตัวเลือกตำแหน่งทรัพย์บนแผนที่
 * - คลิกบนแผนที่เพื่อปักหมุด
 * - ลากหมุดเพื่อปรับตำแหน่ง
 * - ค้นหาชื่อสถานที่/โครงการผ่าน Nominatim (กดปุ่มเท่านั้น)
 */
export function LocationPicker({
  latitude,
  longitude,
  jobSourcePins = [],
  suggestions = [],
  selectedSuggestionIds = [],
  hoveredSuggestionId = null,
  focusRequest = null,
  onToggleSuggestion,
  transportPins = [],
  transitSuggestions = [],
  selectedTransitIds = [],
  hoveredTransitId = null,
  focusTransitRequest = null,
  onToggleTransitSuggestion,
  onChange,
}: {
  latitude: number | null;
  longitude: number | null;
  jobSourcePins?: JobSourcePin[];
  suggestions?: SuggestedJobSource[];
  selectedSuggestionIds?: string[];
  hoveredSuggestionId?: string | null;
  focusRequest?: { id: string; nonce: number } | null;
  onToggleSuggestion?: (osmId: string) => void;
  transportPins?: TransportPin[];
  transitSuggestions?: TransitSuggestion[];
  selectedTransitIds?: string[];
  hoveredTransitId?: string | null;
  focusTransitRequest?: { id: string; nonce: number } | null;
  onToggleTransitSuggestion?: (osmId: string) => void;
  onChange: (latitude: number | null, longitude: number | null) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const ringsRef = useRef<L.LayerGroup | null>(null);
  const jobSourcesRef = useRef<L.LayerGroup | null>(null);
  const suggestionsRef = useRef<L.LayerGroup | null>(null);
  const transportPinsRef = useRef<L.LayerGroup | null>(null);
  const transitSuggestionsRef = useRef<L.LayerGroup | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const toggleSuggestionRef = useRef(onToggleSuggestion);
  toggleSuggestionRef.current = onToggleSuggestion;
  const toggleTransitRef = useRef(onToggleTransitSuggestion);
  toggleTransitRef.current = onToggleTransitSuggestion;

  const abortRef = useRef<AbortController | null>(null);
  const lastSearchAt = useRef(0);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [coordInput, setCoordInput] = useState("");
  const [coordError, setCoordError] = useState("");
  const [coordBusy, setCoordBusy] = useState(false);

  const hasPin = latitude !== null && longitude !== null;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const startLat = latitude ?? DEFAULT_CENTER[0];
    const startLng = longitude ?? DEFAULT_CENTER[1];
    const map = L.map(container, {
      center: [startLat, startLng],
      zoom: latitude !== null ? 13 : DEFAULT_ZOOM,
      scrollWheelZoom: false,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);

    ringsRef.current = L.layerGroup().addTo(map);
    jobSourcesRef.current = L.layerGroup().addTo(map);
    suggestionsRef.current = L.layerGroup().addTo(map);
    transportPinsRef.current = L.layerGroup().addTo(map);
    transitSuggestionsRef.current = L.layerGroup().addTo(map);

    map.on("click", (event: L.LeafletMouseEvent) => {
      onChangeRef.current(roundCoord(event.latlng.lat), roundCoord(event.latlng.lng));
    });

    mapRef.current = map;

    return () => {
      abortRef.current?.abort();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      ringsRef.current = null;
      jobSourcesRef.current = null;
      suggestionsRef.current = null;
      transportPinsRef.current = null;
      transitSuggestionsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // จุดแหล่งงานที่ยืนยันแล้ว (สีตามประเภท) คลิกเพื่อดูชื่อและระยะทาง
  useEffect(() => {
    const group = jobSourcesRef.current;
    if (!group) return;
    group.clearLayers();
    for (const pin of jobSourcePins) {
      const marker = L.circleMarker([pin.latitude, pin.longitude], {
        radius: 7,
        color: "#ffffff",
        weight: 2,
        fillColor: JOB_SOURCE_COLORS[pin.category],
        fillOpacity: 1,
        bubblingMouseEvents: false,
      });
      const distance =
        latitude !== null && longitude !== null
          ? distanceKmBetween(latitude, longitude, pin.latitude, pin.longitude)
          : null;
      const label = document.createElement("span");
      label.textContent = `${pin.name} · ${jobCategoryLabel(pin.category)}${
        distance !== null ? ` · ${formatKm(distance)}` : ""
      }`;
      marker.bindPopup(label, { closeButton: false });
      marker.addTo(group);
    }
  }, [jobSourcePins, latitude, longitude]);

  // ข้อเสนอจาก OSM: จุดกลวง/เส้นประ = ยังไม่ยืนยัน, จุดทึมขึ้น = ติ๊กเลือกไว้
  useEffect(() => {
    const group = suggestionsRef.current;
    if (!group) return;
    group.clearLayers();

    const addedOsmIds = new Set(jobSourcePins.map((pin) => pin.osmId).filter(Boolean));
    for (const item of suggestions) {
      if (addedOsmIds.has(item.osmId)) continue;

      const isSelected = selectedSuggestionIds.includes(item.osmId);
      const isHovered = hoveredSuggestionId === item.osmId;
      const color = JOB_SOURCE_COLORS[item.category];

      const marker = L.circleMarker([item.latitude, item.longitude], {
        radius: isHovered ? 9 : isSelected ? 7 : 5.5,
        color,
        weight: isHovered ? 3 : isSelected ? 2.4 : 1.6,
        dashArray: isSelected ? undefined : "3 4",
        fillColor: color,
        fillOpacity: isSelected ? 0.55 : 0.06,
        bubblingMouseEvents: false,
      });

      const box = document.createElement("div");
      box.className = "suggest-popup";
      const name = document.createElement("strong");
      name.textContent = item.name;
      const meta = document.createElement("span");
      meta.className = "suggest-popup-meta";
      meta.textContent = `${jobCategoryLabel(item.category)} · ${formatKm(item.distanceKm)} · ยังไม่ยืนยัน`;
      const action = document.createElement("button");
      action.type = "button";
      action.className = "suggest-popup-action";
      action.textContent = isSelected ? "ยกเลิกการเลือก" : "เลือกแหล่งงานนี้";
      action.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleSuggestionRef.current?.(item.osmId);
      });

      box.append(name, meta, action);
      marker.bindPopup(box, { closeButton: true, maxWidth: 260, minWidth: 180 });
      marker.addTo(group);
    }
  }, [suggestions, selectedSuggestionIds, hoveredSuggestionId, jobSourcePins]);

  // สถานีเดินทางที่ยืนยันแล้ว
  useEffect(() => {
    const group = transportPinsRef.current;
    if (!group) return;
    group.clearLayers();
    for (const pin of transportPins) {
      const marker = L.marker([pin.latitude, pin.longitude], {
        icon: transitPinIcon("confirmed"),
        title: pin.name,
        keyboard: true,
      });
      const box = document.createElement("div");
      box.className = "suggest-popup";
      const name = document.createElement("strong");
      name.textContent = pin.name;
      const meta = document.createElement("span");
      meta.className = "suggest-popup-meta";
      const distance =
        latitude !== null && longitude !== null
          ? distanceKmBetween(latitude, longitude, pin.latitude, pin.longitude)
          : null;
      meta.textContent = [
        transitModeLabel(pin.mode),
        shortTransitNetwork(pin.network ?? ""),
        distance !== null ? formatKm(distance) : "",
        "ยืนยันแล้ว",
      ]
        .filter(Boolean)
        .join(" · ");
      box.append(name, meta);
      marker.bindPopup(box, { closeButton: true, maxWidth: 260, minWidth: 180 });
      marker.addTo(group);
    }
  }, [transportPins, latitude, longitude]);

  // ข้อเสนอสถานีเดินทางจาก OSM: กล่องเส้นประ = ยังไม่ยืนยัน, กล่องทึม = ติ๊กเลือกไว้
  useEffect(() => {
    const group = transitSuggestionsRef.current;
    if (!group) return;
    group.clearLayers();

    const addedOsmIds = new Set(transportPins.map((pin) => pin.osmId).filter(Boolean));
    for (const item of transitSuggestions) {
      if (addedOsmIds.has(item.osmId)) continue;

      const isSelected = selectedTransitIds.includes(item.osmId);
      const isHovered = hoveredTransitId === item.osmId;
      const marker = L.marker([item.latitude, item.longitude], {
        icon: transitPinIcon(isSelected ? "selected" : "suggestion", isHovered),
        title: `${item.name} (${transitModeLabel(item.mode)})`,
        keyboard: true,
      });

      const box = document.createElement("div");
      box.className = "suggest-popup";
      const name = document.createElement("strong");
      name.textContent = item.name;
      const meta = document.createElement("span");
      meta.className = "suggest-popup-meta";
      meta.textContent = [
        transitModeLabel(item.mode),
        shortTransitNetwork(item.network),
        formatKm(item.distanceKm),
        "ยังไม่ยืนยัน",
      ]
        .filter(Boolean)
        .join(" · ");
      const action = document.createElement("button");
      action.type = "button";
      action.className = "suggest-popup-action";
      action.textContent = isSelected ? "ยกเลิกการเลือก" : "ใช้สถานีนี้";
      action.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleTransitRef.current?.(item.osmId);
      });

      box.append(name, meta, action);
      marker.bindPopup(box, { closeButton: true, maxWidth: 260, minWidth: 180 });
      marker.addTo(group);
    }
  }, [transitSuggestions, selectedTransitIds, hoveredTransitId, transportPins]);

  // เลือกแถวในรายการ → เลื่อนแผนที่ไปยังจุดนั้น
  useEffect(() => {
    if (!focusRequest) return;
    const map = mapRef.current;
    if (!map) return;
    const item = suggestions.find((suggestion) => suggestion.osmId === focusRequest.id);
    if (item) map.panTo([item.latitude, item.longitude], { animate: true });
  }, [focusRequest, suggestions]);

  // เลือกสถานีในรายการ → เลื่อนแผนที่ไปยังสถานีนั้น
  useEffect(() => {
    if (!focusTransitRequest) return;
    const map = mapRef.current;
    if (!map) return;
    const item = transitSuggestions.find((suggestion) => suggestion.osmId === focusTransitRequest.id);
    if (item) map.panTo([item.latitude, item.longitude], { animate: true });
  }, [focusTransitRequest, transitSuggestions]);

  useEffect(() => {
    const map = mapRef.current;
    const group = ringsRef.current;
    if (!map) return;
    if (group) group.clearLayers();

    if (latitude === null || longitude === null) {
      if (markerRef.current) {
        map.removeLayer(markerRef.current);
        markerRef.current = null;
      }
      return;
    }

    if (!markerRef.current) {
      const marker = L.marker([latitude, longitude], {
        icon: pickerPinIcon(),
        draggable: true,
        title: "ตำแหน่งทรัพย์ (ลากเพื่อปรับ)",
      });
      marker.on("dragend", () => {
        const point = marker.getLatLng();
        onChangeRef.current(roundCoord(point.lat), roundCoord(point.lng));
      });
      marker.addTo(map);
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([latitude, longitude]);
    }

    if (group) addRadiusRings(group, latitude, longitude);
  }, [latitude, longitude]);

  const clearPin = () => {
    onChange(null, null);
    setQuery("");
    setResults([]);
    setSearchError("");
    setCoordInput("");
    setCoordError("");
  };

  const applyCoordinates = async () => {
    if (coordBusy) return;
    setCoordError("");
    setCoordBusy(true);
    try {
      const center = mapRef.current?.getCenter();
      const fallback = center
        ? { lat: center.lat, lng: center.lng }
        : { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
      const parsed = await resolveLocationInput(coordInput, fallback);
      if (!parsed) {
        setCoordError(
          "รูปแบบไม่ถูกต้อง ลองวางเป็น “ละติจูด, ลองจิจูด” ลิงก์ Google Maps ที่มีพิกัด หรือ Plus Code เช่น WH8J+FV Bangkok (ลิงก์ย่อ maps.app.goo.gl มักไม่มีพิกัด)",
        );
        return;
      }
      onChange(roundCoord(parsed.lat), roundCoord(parsed.lng));
      setResults([]);
      setSearchError("");
      mapRef.current?.setView([parsed.lat, parsed.lng], 13);
    } finally {
      setCoordBusy(false);
    }
  };

  const handleSearch = async () => {
    const q = query.trim();
    if (q.length < 2) {
      setSearchError("พิมพ์ชื่อสถานที่/โครงการ หรือ Plus Code อย่างน้อย 2 ตัวอักษร");
      return;
    }

    const classification = classifyLocationSearchInput(q);
    if (classification.kind === "invalid_plus_code") {
      abortRef.current?.abort();
      abortRef.current = null;
      setSearching(false);
      setResults([]);
      setSearchError("รูปแบบ Plus Code ไม่ถูกต้อง ตัวอย่าง “WH8J+FV Bangkok” หรือ “7P52WH8J+FV”");
      return;
    }

    const now = Date.now();
    if (now - lastSearchAt.current < 1100) {
      setSearchError("ระบบค้นหาขอให้เว้นระยะอย่างน้อย 1 วินาทีระหว่างการค้นหาแต่ละครั้ง");
      return;
    }
    lastSearchAt.current = now;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSearching(true);
    setSearchError("");
    setResults([]);
    try {
      if (classification.kind === "plus_code") {
        const center = mapRef.current?.getCenter();
        const fallback = center
          ? { lat: center.lat, lng: center.lng }
          : { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
        const resolved = await resolvePlusCodeSearch(q, fallback, controller.signal);
        if (!resolved) {
          if (!controller.signal.aborted) {
            setSearchError("ถอด Plus Code ไม่สำเร็จ ตรวจสอบรูปแบบอีกครั้ง หรือใช้แบบเต็ม เช่น 7P52WH8J+FV");
          }
          return;
        }
        const note =
          resolved.reference === "locality"
            ? `อ้างอิงชื่อท้องที่ ${resolved.locality}`
            : resolved.reference === "map"
              ? "อ้างอิงจุดกลางแผนที่ปัจจุบัน"
              : "รหัสเต็ม ไม่ต้องใช้จุดอ้างอิง";
        setResults([
          {
            id: `plus-${resolved.fullCode}`,
            label: resolved.fullCode,
            lat: resolved.lat,
            lon: resolved.lng,
            kind: "plus_code",
            fullCode: resolved.fullCode,
            note,
          },
        ]);
        return;
      }

      const found = await searchPlaces(q, controller.signal);
      setResults(found);
      if (found.length === 0) {
        setSearchError("ไม่พบสถานที่นี้ ลองชื่ออื่น หรือพิมพ์ Plus Code เช่น WH8J+FV Bangkok");
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError") {
        setSearchError("ค้นหาไม่สำเร็จ ตรวจสอบการเชื่อมต่อแล้วลองใหม่อีกครั้ง");
      }
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  };

  const chooseResult = (place: PlaceResult) => {
    onChange(roundCoord(place.lat), roundCoord(place.lon));
    setResults([]);
    setQuery(place.kind === "plus_code" ? (place.fullCode ?? place.label) : place.label);
    setSearchError("");
    mapRef.current?.setView([place.lat, place.lon], 13);
  };

  const transitPreviewCount = transitSuggestions.filter(
    (item) => !transportPins.some((pin) => pin.osmId === item.osmId),
  ).length;

  return (
    <div className="location-picker">
      <div className="location-search">
        <label className="field-label" htmlFor="location-search-input">
          ค้นหาชื่อสถานที่ / โครงการ หรือ Plus Code (ไม่บังคับ)
        </label>
        <div className="location-search-row">
          <input
            id="location-search-input"
            className="input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void handleSearch();
              }
            }}
            placeholder="เช่น มหาวิทยาลัยเกษตรศาสตร์ หรือ WH8J+FV Bangkok"
            autoComplete="off"
          />
          <button type="button" className="btn btn--ghost" onClick={() => void handleSearch()} disabled={searching}>
            {searching ? "กำลังค้นหา…" : "ค้นหา"}
          </button>
        </div>
        <p className="field-hint">
          ค้นได้ทั้งชื่อสถานที่/โครงการจาก OpenStreetMap (Nominatim) ประเทศไทย และ Plus Code แบบเต็มหรือแบบสั้นที่มีชื่อเมือง
          ระบบจะค้นหาเมื่อกดปุ่มหรือ Enter เท่านั้น ไม่แนะนำผลลัพธ์ระหว่างพิมพ์
        </p>
      </div>

      {searchError && (
        <p className="location-message" role="status">
          {searchError}
        </p>
      )}

      {results.length > 0 && (
        <ul className="location-results" aria-label="ผลการค้นหา">
          {results.map((place) => (
            <li key={place.id}>
              <button type="button" className="location-result" onClick={() => chooseResult(place)}>
                <Icon name="pin" size={15} />
                {place.kind === "plus_code" ? (
                  <span className="location-result-body">
                    <span className="location-result-head">
                      <span className="plus-code-badge">Plus Code</span>
                      <span className="location-result-title">{place.fullCode ?? place.label}</span>
                    </span>
                    <span className="location-result-meta">
                      {place.lat.toFixed(6)}, {place.lon.toFixed(6)}
                      {place.note ? ` · ${place.note}` : ""}
                    </span>
                  </span>
                ) : (
                  <span>{place.label}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="location-map-wrap" id="property-location-map">
        <div ref={containerRef} className="location-map" aria-label="แผนที่สำหรับปักหมุดตำแหน่งทรัพย์" />
      </div>

      <div className="location-foot">
        <p className="location-coordinates">
          {hasPin ? (
            <>
              ปักหมุดที่ {latitude.toFixed(6)}, {longitude.toFixed(6)} คลิกแผนที่หรือลากหมุดเพื่อย้ายตำแหน่ง
            </>
          ) : (
            "ยังไม่ได้ปักหมุด คลิกบนแผนที่เพื่อปักหมุดตำแหน่งทรัพย์ หรือค้นหาจากช่องด้านบน"
          )}
        </p>
        {hasPin && (
          <div className="location-foot-actions">
            <a
              className="btn btn--ghost btn--sm"
              href={`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              เปิดใน Google Maps
              <Icon name="external" size={13} />
            </a>
            <button type="button" className="btn btn--ghost btn--sm btn--danger-text" onClick={clearPin}>
              <Icon name="trash" size={14} />
              ลบหมุด
            </button>
          </div>
        )}
      </div>

      <details className="google-paste">
        <summary>
          <Icon name="pin" size={14} />
          หรือวางพิกัด / Plus Code จาก Google Maps (คัดลอกเอง)
        </summary>
        <div className="google-paste-body">
          <label className="field-label" htmlFor="google-coordinates">
            พิกัดหรือ Plus Code จาก Google Maps (เช่น 13.744127, 100.501556 หรือ WH8J+FV Bangkok)
          </label>
          <div className="location-search-row">
            <input
              id="google-coordinates"
              className="input"
              type="text"
              value={coordInput}
              onChange={(event) => {
                setCoordInput(event.target.value);
                setCoordError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void applyCoordinates();
                }
              }}
              placeholder="เช่น 13.744127, 100.501556 หรือ WH8J+FV Bangkok"
              autoComplete="off"
            />
            <button type="button" className="btn btn--ghost" onClick={() => void applyCoordinates()} disabled={coordBusy}>
              {coordBusy ? "กำลังอ่าน…" : "ใช้พิกัดนี้"}
            </button>
          </div>
          {coordError && (
            <p className="location-message" role="status">
              {coordError}
            </p>
          )}
          <ol className="google-steps">
            <li>เปิด Google Maps แล้วค้นหาทรัพย์หรือแหล่งงาน</li>
            <li>
              บนคอมพิวเตอร์: คลิกขวาที่จุดนั้น → คลิกตัวเลขพิกัดบนสุดของเมนูเพื่อคัดลอก
              หรือคัดลอก Plus Code ที่แสดงในหน้ารายละเอียดสถานที่
            </li>
            <li>วางในช่องด้านบน แล้วกด “ใช้พิกัดนี้”</li>
          </ol>
          <p className="field-hint">
            รองรับพิกัด “ละติจูด, ลองจิจูด” ลิงก์ Google Maps ที่มีพิกัด เช่น …/@13.744127,100.501556,17z หรือ
            …!3d13.744127!4d100.501556 และ Plus Code ทั้งแบบเต็ม (7P52WH8J+FV) หรือแบบสั้นพร้อมชื่อท้องที่
            (WH8J+FV Bangkok) ลิงก์ย่อ maps.app.goo.gl มักไม่มีพิกัดในตัว ให้เปิดลิงก์นั้นแล้วคัดลอกพิกัดจากหน้าแผนที่
          </p>
        </div>
      </details>

      <div className="map-legend map-legend--rings">
        <span className="legend-item">
          <span className="ring-swatch ring-swatch--1" /> 1 กม.
        </span>
        <span className="legend-item">
          <span className="ring-swatch ring-swatch--2" /> 2 กม.
        </span>
        <span className="legend-hint">
          {suggestions.some((item) => !jobSourcePins.some((pin) => pin.osmId === item.osmId))
            ? "จุดกลวง/เส้นประ = ข้อเสนอ OSM (ยังไม่ยืนยัน) · จุดทึบ = ยืนยันแล้ว"
            : jobSourcePins.length > 0
              ? `จุดสี = แหล่งงานที่ยืนยันแล้ว ${jobSourcePins.length} แห่ง · คลิกจุดเพื่อดูชื่อ`
              : "วงกลมรอบตำแหน่งที่ปักหมุด"}
        </span>
      </div>

      {(transitPreviewCount > 0 || transportPins.length > 0) && (
        <div className="map-legend map-legend--transit">
          <span className="legend-item">
            <span className="transit-swatch" /> สถานีเดินทาง
          </span>
          <span className="legend-hint">
            {transitPreviewCount > 0
              ? transportPins.length > 0
                ? "กล่องเส้นประ = ข้อเสนอ · กล่องทึบ = ยืนยันแล้ว"
                : "กล่องเส้นประ = ข้อเสนอที่ยังไม่ยืนยัน"
              : "กล่องทึบ = สถานีที่ยืนยันแล้ว"}
          </span>
        </div>
      )}
    </div>
  );
}
