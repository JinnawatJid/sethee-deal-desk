import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { Icon } from "./Icon";
import {
  distanceKmBetween,
  formatKm,
  JOB_SOURCE_OPTIONS,
  jobCategoryLabel,
  transitModeLabel,
  type JobSourceCategory,
  type JobSourcePin,
  type TransportPin,
} from "../lib/model";
import { resolveLocationInput } from "../lib/geocode";
import {
  MAX_SUGGESTIONS_PER_CATEGORY,
  suggestJobSources,
  type SuggestedJobSource,
} from "../lib/overpass";
import {
  MAX_TRANSIT_SUGGESTIONS,
  suggestTransitStations,
  type TransitSuggestion,
} from "../lib/transit";
import { DEFAULT_CENTER, JOB_SOURCE_COLORS, roundCoord } from "../lib/map";

// OSM "office" รวมมูลนิธิ/สมาคม/สำนักงานเล็ก ๆ ไว้ด้วย จึงไม่ตั้งเป็นค่าที่เลือกให้อัตโนมัติ
const LOW_CONFIDENCE_BUSINESS_KINDS = new Set([
  "foundation",
  "ngo",
  "association",
  "charity",
  "political_party",
  "educational_institution",
  "travel_agent",
  "notary",
  "estate_agent",
  "religion",
]);

function pickDefaultSelection(items: SuggestedJobSource[], pins: JobSourcePin[]): string[] {
  const added = new Set(pins.map((pin) => pin.osmId).filter(Boolean));
  const picked = new Set<string>();
  const perCategory: Record<string, number> = {};
  for (const item of items) {
    if (added.has(item.osmId)) continue;
    if (perCategory[item.category]) continue;
    if (item.category === "business" && LOW_CONFIDENCE_BUSINESS_KINDS.has(item.kind)) continue;
    perCategory[item.category] = 1;
    picked.add(item.osmId);
  }
  return Array.from(picked);
}

function pickDefaultTransitSelection(items: TransitSuggestion[], pins: TransportPin[]): string[] {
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

function shortTransitNetwork(network: string): string {
  return network.split(";")[0].trim();
}

/**
 * ค้นหาแหล่งงานรอบ ๆ 2 กม. จาก OpenStreetMap (Overpass)
 * - ค้นทั้งแหล่งงานและสถานีเดินทางในคลิกเดียว
 * - แนะนำเป็นรายการให้ติ๊ก แล้วเพิ่มที่เลือกทั้งหมดในคลิกเดียว
 * - เพิ่มเองได้ด้วยการวางพิกัด/ลิงก์ Google Maps
 */
export function JobSourceFinder({
  latitude,
  longitude,
  pins,
  suggestions,
  setSuggestions,
  selected,
  setSelected,
  onlySelected,
  setOnlySelected,
  onHoverSuggestion,
  onFocusSuggestion,
  onAdd,
  onRemove,
  transportPins,
  transitSuggestions,
  setTransitSuggestions,
  selectedTransitIds,
  setSelectedTransitIds,
  onHoverTransitSuggestion,
  onFocusTransitSuggestion,
  onAddTransportPins,
  onRemoveTransportPin,
}: {
  latitude: number | null;
  longitude: number | null;
  pins: JobSourcePin[];
  suggestions: SuggestedJobSource[];
  setSuggestions: Dispatch<SetStateAction<SuggestedJobSource[]>>;
  selected: string[];
  setSelected: Dispatch<SetStateAction<string[]>>;
  onlySelected: boolean;
  setOnlySelected: Dispatch<SetStateAction<boolean>>;
  onHoverSuggestion: (osmId: string | null) => void;
  onFocusSuggestion: (osmId: string) => void;
  onAdd: (pins: JobSourcePin[]) => void;
  onRemove: (id: string) => void;
  transportPins: TransportPin[];
  transitSuggestions: TransitSuggestion[];
  setTransitSuggestions: Dispatch<SetStateAction<TransitSuggestion[]>>;
  selectedTransitIds: string[];
  setSelectedTransitIds: Dispatch<SetStateAction<string[]>>;
  onHoverTransitSuggestion: (osmId: string | null) => void;
  onFocusTransitSuggestion: (osmId: string) => void;
  onAddTransportPins: (pins: TransportPin[]) => void;
  onRemoveTransportPin: (id: string) => void;
}) {
  const hasPropertyPin = latitude !== null && longitude !== null;

  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [manualName, setManualName] = useState("");
  const [manualCategory, setManualCategory] = useState<JobSourceCategory>("business");
  const [manualCoordinates, setManualCoordinates] = useState("");
  const [manualError, setManualError] = useState("");
  const [manualBusy, setManualBusy] = useState(false);

  // เปลี่ยนตำแหน่งทรัพย์ = ผลค้นหาเดิมใช้ไม่ได้ (suggestions/selected ถูกล้างโดย parent)
  useEffect(() => {
    setStatus("idle");
    setError("");
    setMessage("");
  }, [latitude, longitude]);

  const addedOsmIds = useMemo(() => new Set(pins.map((pin) => pin.osmId).filter(Boolean)), [pins]);
  const addedTransitOsmIds = useMemo(
    () => new Set(transportPins.map((pin) => pin.osmId).filter(Boolean)),
    [transportPins],
  );

  const visibleSuggestions = useMemo(
    () => (onlySelected ? suggestions.filter((item) => selected.includes(item.osmId)) : suggestions),
    [onlySelected, suggestions, selected],
  );
  const visibleTransitSuggestions = useMemo(
    () =>
      onlySelected
        ? transitSuggestions.filter((item) => selectedTransitIds.includes(item.osmId))
        : transitSuggestions,
    [onlySelected, transitSuggestions, selectedTransitIds],
  );

  const groups = useMemo(
    () =>
      JOB_SOURCE_OPTIONS.map((option) => ({
        option,
        items: visibleSuggestions.filter((item) => item.category === option.id),
      })).filter((group) => group.items.length > 0),
    [visibleSuggestions],
  );

  const available = suggestions.filter((item) => !addedOsmIds.has(item.osmId));
  const availableTransit = transitSuggestions.filter((item) => !addedTransitOsmIds.has(item.osmId));
  const chosenJobCount = available.filter((item) => selected.includes(item.osmId)).length;
  const chosenTransitCount = availableTransit.filter((item) => selectedTransitIds.includes(item.osmId)).length;
  const chosenCount = chosenJobCount + chosenTransitCount;
  const isAdded = (osmId: string) => addedOsmIds.has(osmId);
  const isTransitAdded = (osmId: string) => addedTransitOsmIds.has(osmId);

  const handleSearch = async () => {
    if (!hasPropertyPin) return;
    setStatus("loading");
    setError("");
    setMessage("");
    try {
      const [jobsOutcome, transitOutcome] = await Promise.allSettled([
        suggestJobSources(latitude, longitude),
        suggestTransitStations(latitude, longitude),
      ]);
      const jobsFailed = jobsOutcome.status === "rejected";
      const transitFailed = transitOutcome.status === "rejected";
      if (jobsFailed && transitFailed) {
        setStatus("error");
        setError("ค้นหาแหล่งงานและสถานีเดินทางไม่สำเร็จ ลองอีกครั้ง");
        return;
      }

      const foundJobs = jobsFailed ? [] : jobsOutcome.value;
      const foundTransit = transitFailed ? [] : transitOutcome.value;
      setSuggestions(foundJobs);
      setSelected(pickDefaultSelection(foundJobs, pins));
      setTransitSuggestions(foundTransit);
      setSelectedTransitIds(pickDefaultTransitSelection(foundTransit, transportPins));
      setOnlySelected(false);
      setStatus("done");
      if (jobsFailed) {
        setError("ค้นหาแหล่งงานไม่สำเร็จ แต่ยังแสดงสถานีเดินทางที่พบ");
      } else if (transitFailed) {
        setError("ค้นหาสถานีเดินทางไม่สำเร็จ แต่ยังแสดงแหล่งงานที่พบ");
      }
    } catch {
      setStatus("error");
      setError("ค้นหาแหล่งงานและสถานีเดินทางไม่สำเร็จ ลองอีกครั้ง");
    }
  };

  const toggleSuggestion = (osmId: string) => {
    setSelected((current) => (current.includes(osmId) ? current.filter((id) => id !== osmId) : [...current, osmId]));
  };

  const toggleTransitSuggestion = (osmId: string) => {
    setSelectedTransitIds((current) =>
      current.includes(osmId) ? current.filter((id) => id !== osmId) : [...current, osmId],
    );
  };

  const addSelected = () => {
    const chosenJobs = available.filter((item) => selected.includes(item.osmId));
    const chosenTransit = availableTransit.filter((item) => selectedTransitIds.includes(item.osmId));
    if (chosenJobs.length === 0 && chosenTransit.length === 0) return;

    const newJobPins: JobSourcePin[] = chosenJobs.map((item) => ({
      id: `osm_${item.osmId.replace(/[^a-z0-9]/gi, "_")}`,
      name: item.name,
      category: item.category,
      latitude: item.latitude,
      longitude: item.longitude,
      source: "osm",
      osmId: item.osmId,
    }));
    const newTransitPins: TransportPin[] = chosenTransit.map((item) => ({
      id: `transit_${item.osmId.replace(/[^a-z0-9]/gi, "_")}`,
      name: item.name,
      mode: item.mode,
      latitude: item.latitude,
      longitude: item.longitude,
      source: "osm",
      osmId: item.osmId,
      ...(item.network ? { network: item.network } : {}),
    }));

    if (newJobPins.length > 0) onAdd(newJobPins);
    if (newTransitPins.length > 0) onAddTransportPins(newTransitPins);
    setSelected([]);
    setSelectedTransitIds([]);
    setOnlySelected(false);
    const parts: string[] = [];
    if (newJobPins.length > 0) parts.push(`แหล่งงาน ${newJobPins.length} แห่ง`);
    if (newTransitPins.length > 0) parts.push(`สถานีเดินทาง ${newTransitPins.length} แห่ง`);
    setMessage(`เพิ่ม${parts.join("และ")}แล้ว`);
  };

  const addManual = async () => {
    if (manualBusy) return;
    const name = manualName.trim();
    if (!name) {
      setManualError("กรุณาใส่ชื่อแหล่งงาน");
      return;
    }
    setManualError("");
    setManualBusy(true);
    try {
      const reference = hasPropertyPin
        ? { lat: latitude as number, lng: longitude as number }
        : { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
      const parsed = await resolveLocationInput(manualCoordinates, reference);
      if (!parsed) {
        setManualError(
          "พิกัดไม่ถูกต้อง ลองวางเป็น “ละติจูด, ลองจิจูด” ลิงก์ Google Maps ที่มีพิกัด หรือ Plus Code เช่น WH8J+FV Bangkok",
        );
        return;
      }
      onAdd([
        {
          id: `manual_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name,
          category: manualCategory,
          latitude: roundCoord(parsed.lat),
          longitude: roundCoord(parsed.lng),
          source: "manual",
        },
      ]);
      setManualName("");
      setManualCoordinates("");
      setMessage(`เพิ่มแหล่งงาน “${name}” แล้ว`);
    } finally {
      setManualBusy(false);
    }
  };

  return (
    <section className="job-finder" aria-label="แหล่งงานและสถานีเดินทางรอบทรัพย์">
      <header className="job-finder-head">
        <div>
          <h3>
            <Icon name="building" size={16} />
            แหล่งงานรอบ ๆ 2 กม.
          </h3>
          <p>
            ค้นหาทั้งแหล่งงานและสถานีเดินทางในคลิกเดียว จาก OpenStreetMap ไม่ต้องปักทีละแห่ง
            (แหล่งงานสูงสุด {MAX_SUGGESTIONS_PER_CATEGORY} แห่งต่อประเภท · สถานีเดินทางสูงสุด {MAX_TRANSIT_SUGGESTIONS} สถานี)
          </p>
        </div>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => void handleSearch()} disabled={!hasPropertyPin || status === "loading"}>
          {status === "loading" ? "กำลังค้นหา…" : "ค้นหาแหล่งงานรอบ ๆ"}
        </button>
      </header>

      {!hasPropertyPin && (
        <p className="job-finder-hint">ปักหมุดตำแหน่งทรัพย์บนแผนที่ก่อน แล้วจึงค้นหาแหล่งงานและสถานีเดินทางรอบ ๆ ได้</p>
      )}

      {error && (
        <p className="job-finder-message is-error" role="status">
          {error}
        </p>
      )}
      {message && (
        <p className="job-finder-message is-ok" role="status">
          {message}
        </p>
      )}
      {status === "done" && !error && suggestions.length === 0 && transitSuggestions.length === 0 && (
        <p className="job-finder-hint">
          ไม่พบแหล่งงานหรือสถานีเดินทางในระยะ 2 กม. จาก OpenStreetMap ข้อมูลอาจยังไม่ครบ
          ลองค้นหาใน Google Maps แล้วเพิ่มเองด้านล่างได้
        </p>
      )}

      {(suggestions.length > 0 || transitSuggestions.length > 0) && (
        <div className="job-suggestions">
          <div className="job-suggestions-tools">
            <span>
              พบแหล่งงาน {suggestions.length} แห่ง และสถานีเดินทาง {transitSuggestions.length} สถานี ในระยะ 2 กม.
              · ผลค้นหายังไม่ยืนยัน
            </span>
            <div className="job-suggestions-controls">
              <label className="job-only-selected">
                <input
                  type="checkbox"
                  checked={onlySelected}
                  onChange={(event) => setOnlySelected(event.target.checked)}
                />
                แสดงเฉพาะที่เลือก
              </label>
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
                onClick={() => {
                  setSelected(available.map((item) => item.osmId));
                  setSelectedTransitIds(availableTransit.map((item) => item.osmId));
                }}
                disabled={available.length === 0 && availableTransit.length === 0}
              >
                เลือกทั้งหมด
              </button>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setSelected([]);
                  setSelectedTransitIds([]);
                }}
                disabled={selected.length === 0 && selectedTransitIds.length === 0}
              >
                ล้างที่เลือก
              </button>
            </div>
          </div>

          {onlySelected && visibleSuggestions.length === 0 && visibleTransitSuggestions.length === 0 ? (
            <p className="job-finder-hint">ยังไม่ได้เลือกรายการ ปิด “แสดงเฉพาะที่เลือก” เพื่อดูทั้งหมด</p>
          ) : (
            <>
              {groups.length > 0 && (
                <div className="job-suggestion-groups">
                  {groups.map((group) => (
                    <div key={group.option.id} className="job-suggestion-group">
                      <h4>
                        <span className="job-color-dot" style={{ background: JOB_SOURCE_COLORS[group.option.id as JobSourceCategory] }} />
                        {group.option.label}
                        <span className="job-group-count">{group.items.length}</span>
                      </h4>
                      <ul>
                        {group.items.map((item) => {
                          const added = isAdded(item.osmId);
                          return (
                            <li key={item.osmId}>
                              <label
                                className={`job-suggestion ${added ? "is-added" : ""}`}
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
                                <span className="job-suggestion-name">{item.name}</span>
                                <span className="job-suggestion-distance">{formatKm(item.distanceKm)}</span>
                                {added && <span className="job-added-badge">เพิ่มแล้ว</span>}
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              {visibleTransitSuggestions.length > 0 && (
                <div className="transit-suggestions">
                  <h4 className="transit-group-title">
                    <span className="transit-swatch" />
                    สถานีเดินทาง
                    <span className="job-group-count">{visibleTransitSuggestions.length}</span>
                  </h4>
                  <ul className="transit-suggestions-list">
                    {visibleTransitSuggestions.map((item) => {
                      const added = isTransitAdded(item.osmId);
                      const modeLabel = transitModeLabel(item.mode);
                      const networkLabel = shortTransitNetwork(item.network);
                      const showNetwork = networkLabel && networkLabel.toLowerCase() !== modeLabel.toLowerCase();
                      return (
                        <li key={item.osmId}>
                          <label
                            className={`transit-suggestion ${added ? "is-added" : ""}`}
                            onMouseEnter={added ? undefined : () => onHoverTransitSuggestion(item.osmId)}
                            onMouseLeave={added ? undefined : () => onHoverTransitSuggestion(null)}
                            onFocus={added ? undefined : () => onHoverTransitSuggestion(item.osmId)}
                            onBlur={added ? undefined : () => onHoverTransitSuggestion(null)}
                          >
                            <input
                              type="checkbox"
                              checked={added || selectedTransitIds.includes(item.osmId)}
                              disabled={added}
                              onChange={() => {
                                toggleTransitSuggestion(item.osmId);
                                onFocusTransitSuggestion(item.osmId);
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
                </div>
              )}
            </>
          )}

          <div className="job-suggestions-actions">
            <button type="button" className="btn btn--primary btn--sm" onClick={addSelected} disabled={chosenCount === 0}>
              <Icon name="plus" size={14} />
              เพิ่มที่เลือก ({chosenCount})
            </button>
            <span className="job-attribution">ข้อมูลจาก OpenStreetMap อาจไม่ครบทุกแห่ง ตรวจสอบก่อนยืนยัน</span>
          </div>
        </div>
      )}

      {pins.length > 0 && (
        <div className="job-confirmed">
          <h4>แหล่งงานที่ยืนยันแล้ว ({pins.length})</h4>
          <ul>
            {pins.map((pin) => {
              const distance = hasPropertyPin
                ? distanceKmBetween(latitude as number, longitude as number, pin.latitude, pin.longitude)
                : null;
              const inRange = distance !== null && distance <= 2;
              return (
                <li key={pin.id}>
                  <span className="job-color-dot" style={{ background: JOB_SOURCE_COLORS[pin.category] }} />
                  <span className="job-confirmed-name">{pin.name}</span>
                  <span className="job-confirmed-category">{jobCategoryLabel(pin.category)}</span>
                  {distance !== null && (
                    <span className={`job-distance ${inRange ? "is-in" : "is-out"}`}>
                      {formatKm(distance)} · {inRange ? (distance <= 1 ? "ใกล้กว่า 1 กม." : "ในระยะ 1–2 กม.") : "เกิน 2 กม."}
                    </span>
                  )}
                  <button type="button" className="job-remove" onClick={() => onRemove(pin.id)} aria-label={`ลบ ${pin.name}`}>
                    <Icon name="close" size={13} />
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="job-confirmed-note">ระยะทางเป็นเส้นตรงจากพิกัดทรัพย์ถึงพิกัดแหล่งงาน (โดยประมาณ)</p>
        </div>
      )}

      {transportPins.length > 0 && (
        <div className="transit-confirmed">
          <h4>สถานีเดินทางที่ยืนยันแล้ว ({transportPins.length})</h4>
          <ul>
            {transportPins.map((pin) => {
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
                      {formatKm(distance)} · {inRange ? (distance <= 1 ? "ใกล้กว่า 1 กม." : "ในระยะ 1–2 กม.") : "เกิน 2 กม."}
                    </span>
                  )}
                  <button
                    type="button"
                    className="job-remove"
                    onClick={() => onRemoveTransportPin(pin.id)}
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

      <details className="job-manual">
        <summary>ไม่พบใน OSM ก็เพิ่มแหล่งงานเองได้จากพิกัดหรือ Plus Code Google Maps</summary>
        <div className="job-manual-body">
          <div className="grid-2">
            <div className="field">
              <label className="field-label" htmlFor="job-manual-name">
                ชื่อแหล่งงาน
              </label>
              <input
                id="job-manual-name"
                className="input"
                type="text"
                value={manualName}
                onChange={(event) => setManualName(event.target.value)}
                placeholder="เช่น นิคมอุตสาหกรรมบางปู"
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="job-manual-category">
                ประเภท
              </label>
              <select
                id="job-manual-category"
                className="input"
                value={manualCategory}
                onChange={(event) => setManualCategory(event.target.value as JobSourceCategory)}
              >
                {JOB_SOURCE_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="job-manual-coordinates">
              พิกัด หรือ Plus Code (หรือลิงก์ Google Maps ที่มีพิกัด)
            </label>
            <div className="location-search-row">
              <input
                id="job-manual-coordinates"
                className="input"
                type="text"
                value={manualCoordinates}
                onChange={(event) => setManualCoordinates(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void addManual();
                  }
                }}
                placeholder="เช่น 13.500000, 100.980000 หรือ WH8J+FV Bangkok"
                autoComplete="off"
              />
              <button type="button" className="btn btn--ghost" onClick={() => void addManual()} disabled={manualBusy}>
                {manualBusy ? "กำลังอ่าน…" : "เพิ่มแหล่งงานนี้"}
              </button>
            </div>
          </div>
          {manualError && (
            <p className="job-finder-message is-error" role="status">
              {manualError}
            </p>
          )}
          <p className="field-hint">
            ใน Google Maps คลิกขวาที่จุดนั้น → คัดลอกตัวเลขพิกัด แล้ววางที่นี่
            หรือใช้ Plus Code จาก Google Maps เช่น WH8J+FV Bangkok
          </p>
        </div>
      </details>
    </section>
  );
}
