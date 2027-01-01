import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { Icon } from "./Icon";
import {
  distanceKmBetween,
  formatKm,
  transitModeLabel,
  type TransportPin,
} from "../lib/model";
import {
  MAX_TRANSIT_SUGGESTIONS,
  suggestTransitStations,
  type TransitSuggestion,
} from "../lib/transit";

function pickDefaultSelection(items: TransitSuggestion[], pins: TransportPin[]): string[] {
  const added = new Set(pins.map((pin) => pin.osmId).filter(Boolean));
  const picked = new Set<string>();
  const perMode = new Set<string>();
  for (const item of items) {
    if (added.has(item.osmId) || perMode.has(item.mode)) continue;
    perMode.add(item.mode);
    picked.add(item.osmId);
  }
  return Array.from(picked);
}

function shortNetwork(network: string): string {
  return network.split(";")[0].trim();
}

/**
 * ค้นหาสถานีเดินทางรอบ ๆ 2 กม. จาก OpenStreetMap (Overpass)
 * แยกจากแหล่งงาน: ใช้เป็นข้อมูลการเดินทางสะดวกตามกฎทองข้อ 1
 */
export function TransitFinder({
  latitude,
  longitude,
  pins,
  suggestions,
  setSuggestions,
  selected,
  setSelected,
  onHoverSuggestion,
  onFocusSuggestion,
  onAdd,
  onRemove,
}: {
  latitude: number | null;
  longitude: number | null;
  pins: TransportPin[];
  suggestions: TransitSuggestion[];
  setSuggestions: Dispatch<SetStateAction<TransitSuggestion[]>>;
  selected: string[];
  setSelected: Dispatch<SetStateAction<string[]>>;
  onHoverSuggestion: (osmId: string | null) => void;
  onFocusSuggestion: (osmId: string) => void;
  onAdd: (pins: TransportPin[]) => void;
  onRemove: (id: string) => void;
}) {
  const hasPropertyPin = latitude !== null && longitude !== null;

  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    setStatus("idle");
    setError("");
    setMessage("");
  }, [latitude, longitude]);

  const addedOsmIds = useMemo(() => new Set(pins.map((pin) => pin.osmId).filter(Boolean)), [pins]);
  const available = suggestions.filter((item) => !addedOsmIds.has(item.osmId));
  const chosenCount = available.filter((item) => selected.includes(item.osmId)).length;
  const isAdded = (osmId: string) => addedOsmIds.has(osmId);

  const handleSearch = async () => {
    if (!hasPropertyPin || status === "loading") return;
    setStatus("loading");
    setError("");
    setMessage("");
    try {
      const found = await suggestTransitStations(latitude, longitude);
      setSuggestions(found);
      setSelected(pickDefaultSelection(found, pins));
      setStatus("done");
    } catch {
      setStatus("error");
      setError("ค้นหาสถานีไม่สำเร็จ ลองอีกครั้ง");
    }
  };

  const toggleSuggestion = (osmId: string) => {
    setSelected((current) =>
      current.includes(osmId) ? current.filter((id) => id !== osmId) : [...current, osmId],
    );
  };

  const addSelected = () => {
    const chosen = available.filter((item) => selected.includes(item.osmId));
    if (chosen.length === 0) return;
    const newPins: TransportPin[] = chosen.map((item) => ({
      id: `transit_${item.osmId.replace(/[^a-z0-9]/gi, "_")}`,
      name: item.name,
      mode: item.mode,
      latitude: item.latitude,
      longitude: item.longitude,
      source: "osm",
      osmId: item.osmId,
      ...(item.network ? { network: item.network } : {}),
    }));
    onAdd(newPins);
    setSelected([]);
    setMessage(`เพิ่มสถานีเดินทาง ${newPins.length} แห่งแล้ว`);
  };

  return (
    <section className="transit-finder" aria-label="สถานีเดินทางใกล้เคียง">
      <header className="transit-finder-head">
        <div>
          <h3>
            <Icon name="train" size={16} />
            สถานีเดินทางรอบ ๆ 2 กม.
          </h3>
          <p>
            ค้นหาสถานีรถไฟฟ้า รถไฟ และสถานีรถโดยสารจาก OpenStreetMap ภายใน 2 กม.
            แล้วเลือกเป็นชุด (แสดงสูงสุด {MAX_TRANSIT_SUGGESTIONS} สถานีที่ใกล้ที่สุด)
          </p>
        </div>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => void handleSearch()}
          disabled={!hasPropertyPin || status === "loading"}
        >
          {status === "loading" ? "กำลังค้นหา…" : "ค้นหาสถานีใกล้ ๆ"}
        </button>
      </header>

      {!hasPropertyPin && (
        <p className="transit-finder-hint">ปักหมุดตำแหน่งทรัพย์บนแผนที่ก่อน แล้วจึงค้นหาสถานีรอบ ๆ ได้</p>
      )}

      {error && (
        <p className="transit-finder-message is-error" role="status">
          {error}
        </p>
      )}
      {message && (
        <p className="transit-finder-message is-ok" role="status">
          {message}
        </p>
      )}
      {status === "done" && suggestions.length === 0 && (
        <p className="transit-finder-hint">
          ไม่พบสถานีเดินทางในระยะ 2 กม. จาก OpenStreetMap ข้อมูลอาจยังไม่ครบ
          ลองค้นหาใน Google Maps แล้วเลือก “อื่น ๆ” ในหัวข้อการเดินทางสะดวกได้
        </p>
      )}

      {suggestions.length > 0 && (
        <div className="transit-suggestions">
          <div className="transit-suggestions-tools">
            <span>พบ {suggestions.length} สถานีในระยะ 2 กม. · กล่องเส้นประบนแผนที่คือสถานีที่ยังไม่ยืนยัน</span>
            <div className="transit-suggestions-controls">
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  document
                    .getElementById("property-location-map")
                    ?.scrollIntoView({ behavior: "smooth", block: "center" });
                }}
              >
                ดูบนแผนที่ ↑
              </button>
              <button
                type="button"
                className="link-btn"
                onClick={() => setSelected(available.map((item) => item.osmId))}
                disabled={available.length === 0}
              >
                เลือกทั้งหมด
              </button>
              <button type="button" className="link-btn" onClick={() => setSelected([])} disabled={selected.length === 0}>
                ล้างที่เลือก
              </button>
            </div>
          </div>

          <ul className="transit-suggestions-list">
            {suggestions.map((item) => {
              const added = isAdded(item.osmId);
              const modeLabel = transitModeLabel(item.mode);
              const networkLabel = shortNetwork(item.network);
              const showNetwork = networkLabel && networkLabel.toLowerCase() !== modeLabel.toLowerCase();
              return (
                <li key={item.osmId}>
                  <label
                    className={`transit-suggestion ${added ? "is-added" : ""}`}
                    onMouseEnter={added ? undefined : () => onHoverSuggestion(item.osmId)}
                    onMouseLeave={added ? undefined : () => onHoverSuggestion(null)}
                    onFocus={added ? undefined : () => onHoverSuggestion(item.osmId)}
                    onBlur={added ? undefined : () => onHoverSuggestion(null)}
                  >
                    <input
                      type="checkbox"
                      checked={added || selected.includes(item.osmId)}
                      disabled={added}
                      onChange={() => {
                        toggleSuggestion(item.osmId);
                        onFocusSuggestion(item.osmId);
                      }}
                    />
                    <span className="transit-mode-chip">{modeLabel}</span>
                    <span className="transit-suggestion-name">{item.name}</span>
                    {showNetwork && <span className="transit-suggestion-network">{networkLabel}</span>}
                    <span className="transit-suggestion-distance">{formatKm(item.distanceKm)}</span>
                    {added && <span className="job-added-badge">เพิ่มแล้ว</span>}
                  </label>
                </li>
              );
            })}
          </ul>

          <div className="transit-suggestions-actions">
            <button type="button" className="btn btn--primary btn--sm" onClick={addSelected} disabled={chosenCount === 0}>
              <Icon name="plus" size={14} />
              เพิ่มสถานีที่เลือก ({chosenCount})
            </button>
            <span className="job-attribution">ข้อมูลจาก OpenStreetMap อาจไม่ครบทุกแห่ง ตรวจสอบก่อนยืนยัน</span>
          </div>
        </div>
      )}

      {pins.length > 0 && (
        <div className="transit-confirmed">
          <h4>สถานีเดินทางที่ยืนยันแล้ว ({pins.length})</h4>
          <ul>
            {pins.map((pin) => {
              const distance = hasPropertyPin
                ? distanceKmBetween(latitude as number, longitude as number, pin.latitude, pin.longitude)
                : null;
              const inRange = distance !== null && distance <= 2;
              return (
                <li key={pin.id}>
                  <span className="transit-mode-chip">{transitModeLabel(pin.mode)}</span>
                  <span className="transit-confirmed-name">{pin.name}</span>
                  {distance !== null && (
                    <span className={`job-distance ${inRange ? "is-in" : "is-out"}`}>
                      {formatKm(distance)} ·{" "}
                      {inRange ? (distance <= 1 ? "ใกล้กว่า 1 กม." : "ในระยะ 1–2 กม.") : "เกิน 2 กม."}
                    </span>
                  )}
                  <button
                    type="button"
                    className="job-remove"
                    onClick={() => onRemove(pin.id)}
                    aria-label={`ลบ ${pin.name}`}
                  >
                    <Icon name="close" size={13} />
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="job-confirmed-note">ระยะทางเป็นเส้นตรงจากพิกัดทรัพย์ถึงสถานี (โดยประมาณ)</p>
        </div>
      )}
    </section>
  );
}
