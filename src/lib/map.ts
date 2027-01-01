import L from "leaflet";
import type { CandidateStatus, JobSourceCategory } from "./model";

/** จุดเริ่มต้นเมื่อทรัพย์ยังไม่มีหมุดคือกรุงเทพฯ */
export const DEFAULT_CENTER: L.LatLngTuple = [13.7563, 100.5018];
export const DEFAULT_ZOOM = 11;

export const STATUS_COLORS: Record<CandidateStatus, string> = {
  considering: "#7a8a80",
  passed: "#0f8a5f",
  unsure: "#c79a2e",
  rejected: "#a93e2c",
};

/** สีของจุดแหล่งงานตามหมวด */
export const JOB_SOURCE_COLORS: Record<JobSourceCategory, string> = {
  business: "#0c6b4c",
  industrial: "#7a5c3e",
  university: "#2f6e9e",
  government: "#8f6a15",
  other: "#6c7b72",
};

const TRAIN_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M9 14h.01M15 14h.01M8 21l2-3M16 21l-2-3"/></svg>`;

export type TransitPinState = "suggestion" | "selected" | "confirmed";

/** หมุดสถานีเดินทาง (สี่เหลี่ยมมน + ไอคอนรถไฟ) แยกจากจุดแหล่งงานที่เป็นวงกลม */
export function transitPinIcon(state: TransitPinState, hovered = false): L.DivIcon {
  return L.divIcon({
    className: `transit-icon-wrapper ${hovered ? "is-hovered" : ""}`,
    html: `<span class="transit-pin transit-pin--${state}">${TRAIN_ICON_SVG}</span>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
}

const PIN_SVG = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 38" width="30" height="40" aria-hidden="true">
    <path d="M14 1.5C7.1 1.5 1.5 7.1 1.5 14c0 9.7 12.5 22.5 12.5 22.5S26.5 23.7 26.5 14C26.5 7.1 20.9 1.5 14 1.5Z"
      fill="${color}" stroke="#ffffff" stroke-width="2"/>
    <circle cx="14" cy="13.5" r="4.6" fill="#ffffff"/>
  </svg>`;

export function propertyPinIcon(status: CandidateStatus, selected = false): L.DivIcon {
  return L.divIcon({
    className: `map-pin-wrapper ${selected ? "is-selected" : ""}`,
    html: `<span class="map-pin">${PIN_SVG(STATUS_COLORS[status])}</span>`,
    iconSize: [30, 40],
    iconAnchor: [15, 38],
    popupAnchor: [0, -34],
  });
}

export function pickerPinIcon(): L.DivIcon {
  return L.divIcon({
    className: "map-pin-wrapper is-picker",
    html: `<span class="map-pin">${PIN_SVG("#0c6b4c")}</span>`,
    iconSize: [30, 40],
    iconAnchor: [15, 38],
  });
}

/** วงกลมรัศมี 1 กม. (เส้นประ) และ 2 กม. (เส้นทึบ) รอบตำแหน่งทรัพย์ */
export function addRadiusRings(group: L.LayerGroup, lat: number, lng: number): void {
  L.circle([lat, lng], {
    radius: 1000,
    color: "#8f6a15",
    weight: 1.6,
    dashArray: "6 6",
    fill: false,
    interactive: false,
  }).addTo(group);
  L.circle([lat, lng], {
    radius: 2000,
    color: "#0c6b4c",
    weight: 2,
    fillColor: "#0c6b4c",
    fillOpacity: 0.05,
    interactive: false,
  }).addTo(group);
}

export function roundCoord(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}
