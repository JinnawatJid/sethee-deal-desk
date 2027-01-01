import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Icon } from "./Icon";
import {
  distanceKmBetween,
  formatKm,
  getStatusOption,
  hasCoordinates,
  STATUS_OPTIONS,
  transitModeLabel,
  type Candidate,
} from "../lib/model";
import {
  addRadiusRings,
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  JOB_SOURCE_COLORS,
  propertyPinIcon,
  STATUS_COLORS,
  transitPinIcon,
} from "../lib/map";

/**
 * แผนที่ทรัพย์ทั้งหมดในรายการ (Leaflet + OpenStreetMap)
 * - หมุดสีตามสถานะ
 * - คลิกหมุด → popup สรุป + ลิงก์แก้ไข
 * - วงกลม 1 กม. (เส้นประ) และ 2 กม. (เส้นทึบ) รอบหมุดที่เลือก
 */
export function MapView({
  candidates,
  emptyTitle = "ยังไม่มีทรัพย์ที่ปักหมุด",
  emptyHint = "เปิด “แก้ไข” ที่ทรัพย์ แล้วคลิกบนแผนที่เพื่อปักหมุด",
}: {
  candidates: Candidate[];
  emptyTitle?: string;
  emptyHint?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const ringsRef = useRef<L.LayerGroup | null>(null);
  const fittedRef = useRef(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const pinned = candidates.filter(hasCoordinates);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      scrollWheelZoom: false,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);

    markersRef.current = L.layerGroup().addTo(map);
    ringsRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
      ringsRef.current = null;
      fittedRef.current = false;
    };
  }, []);

  // แผนที่อาจถูกสร้างตอน container ยังซ่อนอยู่ (มือถือ) จึงปรับขนาดเมื่อแสดงผล
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      mapRef.current?.invalidateSize();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // สร้าง/อัปเดตหมุดเมื่อรายการเปลี่ยน (ไม่ผูกกับ selectedId เพื่อไม่ให้ popup ปิดเอง)
  useEffect(() => {
    const map = mapRef.current;
    const group = markersRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const pinnedNow = candidates.filter(hasCoordinates);

    for (const candidate of pinnedNow) {
      const marker = L.marker([candidate.latitude as number, candidate.longitude as number], {
        icon: propertyPinIcon(candidate.status),
        title: candidate.name,
      });

      const popup = document.createElement("div");
      popup.className = "map-popup";

      const head = document.createElement("div");
      head.className = "map-popup-head";
      const name = document.createElement("strong");
      name.textContent = candidate.name;
      const badge = document.createElement("span");
      badge.className = `map-popup-status map-popup-status--${candidate.status}`;
      badge.textContent = getStatusOption(candidate.status).label;
      head.append(name, badge);

      const meta = document.createElement("p");
      meta.className = "map-popup-meta";
      meta.textContent = [candidate.area, candidate.distanceKm !== null ? `≈ ${formatKm(candidate.distanceKm)} จากแหล่งงาน` : ""]
        .filter(Boolean)
        .join(" · ");

      const link = document.createElement("a");
      link.className = "map-popup-link";
      link.href = `#/edit/${encodeURIComponent(candidate.id)}`;
      link.textContent = "แก้ไขทรัพย์";

      popup.append(head, meta, link);
      if (!meta.textContent) popup.removeChild(meta);

      marker.bindPopup(popup, { closeButton: true, maxWidth: 260, minWidth: 190 });
      marker.on("click", () => setSelectedId(candidate.id));
      marker.addTo(group);
    }

    setSelectedId((previous) =>
      previous && pinnedNow.some((candidate) => candidate.id === previous) ? previous : null,
    );
    if (pinnedNow.length === 1) {
      const only = pinnedNow[0];
      setSelectedId((previous) => previous ?? only.id);
    }

    if (pinnedNow.length > 0 && !fittedRef.current) {
      fittedRef.current = true;
      if (pinnedNow.length === 1) {
        const only = pinnedNow[0];
        map.setView([only.latitude as number, only.longitude as number], 14);
      } else {
        map.fitBounds(
          L.latLngBounds(pinnedNow.map((candidate) => [candidate.latitude as number, candidate.longitude as number])),
          { padding: [36, 36], maxZoom: 14 },
        );
      }
    }
  }, [candidates]);

  // วงกลม 1–2 กม. รอบหมุดที่เลือก
  useEffect(() => {
    const group = ringsRef.current;
    if (!group) return;
    group.clearLayers();
    const selected = candidates.find((candidate) => candidate.id === selectedId);
    if (selected && hasCoordinates(selected)) {
      addRadiusRings(group, selected.latitude as number, selected.longitude as number);
      for (const job of selected.jobSourcePins) {
        const marker = L.circleMarker([job.latitude, job.longitude], {
          radius: 6,
          color: "#ffffff",
          weight: 1.5,
          fillColor: JOB_SOURCE_COLORS[job.category],
          fillOpacity: 1,
          bubblingMouseEvents: false,
        });
        const label = document.createElement("span");
        label.textContent = `${job.name} · ${formatKm(
          distanceKmBetween(selected.latitude as number, selected.longitude as number, job.latitude, job.longitude),
        )}`;
        marker.bindPopup(label, { closeButton: false });
        marker.addTo(group);
      }
      for (const station of selected.transportPins) {
        const marker = L.marker([station.latitude, station.longitude], {
          icon: transitPinIcon("confirmed"),
          title: station.name,
          keyboard: true,
        });
        const label = document.createElement("span");
        label.textContent = `${station.name} · ${transitModeLabel(station.mode)} · ${formatKm(
          distanceKmBetween(selected.latitude as number, selected.longitude as number, station.latitude, station.longitude),
        )}`;
        marker.bindPopup(label, { closeButton: false });
        marker.addTo(group);
      }
    }
  }, [candidates, selectedId]);

  const fitAll = () => {
    const map = mapRef.current;
    if (!map) return;
    const pinnedNow = candidates.filter(hasCoordinates);
    if (pinnedNow.length === 0) return;
    if (pinnedNow.length === 1) {
      const only = pinnedNow[0];
      map.setView([only.latitude as number, only.longitude as number], 14);
      return;
    }
    map.fitBounds(
      L.latLngBounds(pinnedNow.map((candidate) => [candidate.latitude as number, candidate.longitude as number])),
      { padding: [36, 36], maxZoom: 14 },
    );
  };

  const selectedForLegend = candidates.find((candidate) => candidate.id === selectedId);
  const hasTransportLegend = Boolean(selectedForLegend?.transportPins.length);

  return (
    <section className="map-card" aria-label="แผนที่ทรัพย์ที่กำลังพิจารณา">
      <header className="map-head">
        <div>
          <h2>
            <Icon name="pin" size={17} />
            แผนที่ทรัพย์
          </h2>
          <p>
            ปักหมุดแล้ว {pinned.length} จาก {candidates.length} รายการ
          </p>
        </div>
        <button type="button" className="btn btn--ghost btn--sm" onClick={fitAll} disabled={pinned.length === 0}>
          <Icon name="pin" size={14} />
          แสดงหมุดทั้งหมด
        </button>
      </header>

      <div className="map-canvas-wrap">
        <div ref={containerRef} className="map-canvas" aria-label="แผนที่แสดงตำแหน่งทรัพย์" />
        {pinned.length === 0 && (
          <div className="map-empty-overlay">
            <Icon name="pin" size={24} />
            <strong>{emptyTitle}</strong>
            <span>{emptyHint}</span>
          </div>
        )}
      </div>

      <div className="map-legend" aria-label="คำอธิบายแผนที่">
        <span className="legend-title">สถานะหมุด</span>
        {STATUS_OPTIONS.map((option) => (
          <span key={option.value} className="legend-item">
            <span className="legend-dot" style={{ background: STATUS_COLORS[option.value] }} />
            {option.label}
          </span>
        ))}
      </div>
      <div className="map-legend map-legend--rings">
        <span className="legend-item">
          <span className="ring-swatch ring-swatch--1" /> 1 กม.
        </span>
        <span className="legend-item">
          <span className="ring-swatch ring-swatch--2" /> 2 กม.
        </span>
        {hasTransportLegend && (
          <span className="legend-item">
            <span className="transit-swatch" /> สถานีเดินทาง
          </span>
        )}
        <span className="legend-hint">คลิกหมุดเพื่อดูวงกลมและแหล่งงานของทรัพย์</span>
      </div>
    </section>
  );
}
