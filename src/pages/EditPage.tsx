import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "../components/Icon";
import { JobSourceFinder } from "../components/JobSourceFinder";
import { LocationPicker } from "../components/LocationPicker";
import { ThousandsInput } from "../components/ThousandsInput";
import type { SuggestedJobSource } from "../lib/overpass";
import type { TransitSuggestion } from "../lib/transit";
import {
  createCandidateDraft,
  isHttpUrl,
  STATUS_OPTIONS,
  type Candidate,
  type CandidateStatus,
  type JobSourcePin,
  type TransportPin,
} from "../lib/model";

export function EditPage({
  existing,
  onSave,
  onDelete,
  }: {
  existing?: Candidate;
  onSave: (candidate: Candidate) => void | Promise<void>;
  onDelete: (id: string) => void;
}) {
  const [draft, setDraft] = useState<Candidate>(() => existing ?? createCandidateDraft());
  const [error, setError] = useState("");
  const isEdit = Boolean(existing);
  const [showSaveBar, setShowSaveBar] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const actions = document.getElementById("form-actions");
    if (!actions || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setShowSaveBar(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(actions);
    return () => observer.disconnect();
  }, []);

  // ผลค้นหาแหล่งงานเป็นข้อมูลชั่วคราว (ไม่ถูกบันทึกจนกว่าจะกดเพิ่ม) และแชร์ระหว่างรายการกับแผนที่
  const [suggestions, setSuggestions] = useState<SuggestedJobSource[]>([]);
  const [selectedSuggestionIds, setSelectedSuggestionIds] = useState<string[]>([]);
  const [onlySelectedSuggestions, setOnlySelectedSuggestions] = useState(false);
  const [hoveredSuggestionId, setHoveredSuggestionId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ id: string; nonce: number } | null>(null);

  // ผลค้นหาสถานีเดินทางก็เป็นข้อมูลชั่วคราวเช่นกัน แชร์รายการกับแผนที่
  const [transitSuggestions, setTransitSuggestions] = useState<TransitSuggestion[]>([]);
  const [selectedTransitIds, setSelectedTransitIds] = useState<string[]>([]);
  const [hoveredTransitId, setHoveredTransitId] = useState<string | null>(null);
  const [transitFocusRequest, setTransitFocusRequest] = useState<{ id: string; nonce: number } | null>(null);

  useEffect(() => {
    setSuggestions([]);
    setSelectedSuggestionIds([]);
    setOnlySelectedSuggestions(false);
    setHoveredSuggestionId(null);
    setFocusRequest(null);
    setTransitSuggestions([]);
    setSelectedTransitIds([]);
    setHoveredTransitId(null);
    setTransitFocusRequest(null);
  }, [draft.latitude, draft.longitude]);

  const set = <K extends keyof Candidate>(key: K, value: Candidate[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError("");
  };

  const showFormError = (message: string) => {
    setError(message);
    window.setTimeout(() => {
      document.getElementById("form-error")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 0);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    if (!draft.name.trim()) {
      showFormError("กรุณาใส่ชื่อทรัพย์หรือโครงการ");
      return;
    }
    if (draft.listingUrl.trim() && !isHttpUrl(draft.listingUrl)) {
      showFormError("ลิงก์ประกาศต้องขึ้นต้นด้วย http:// หรือ https://");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onSave({ ...draft, name: draft.name.trim(), area: draft.area.trim(), listingUrl: draft.listingUrl.trim() });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  const addJobSourcePins = (pins: JobSourcePin[]) => {
    setDraft((current) => {
      const existingOsmIds = new Set(current.jobSourcePins.map((pin) => pin.osmId).filter(Boolean));
      const fresh = pins.filter((pin) => !pin.osmId || !existingOsmIds.has(pin.osmId));
      if (fresh.length === 0) return current;
      const categories = new Set(current.jobSources);
      for (const pin of fresh) categories.add(pin.category);
      return {
        ...current,
        jobSourcePins: [...current.jobSourcePins, ...fresh],
        jobSources: Array.from(categories),
      };
    });
  };

  const removeJobSourcePin = (id: string) => {
    setDraft((current) => ({ ...current, jobSourcePins: current.jobSourcePins.filter((pin) => pin.id !== id) }));
  };

  const addTransportPins = (pins: TransportPin[]) => {
    setDraft((current) => {
      const existingOsmIds = new Set(current.transportPins.map((pin) => pin.osmId).filter(Boolean));
      const fresh = pins.filter((pin) => !pin.osmId || !existingOsmIds.has(pin.osmId));
      if (fresh.length === 0) return current;

      const transport = new Set(current.transport);
      let transportOther = current.transportOther;
      for (const pin of fresh) {
        if (pin.mode === "bts" || pin.mode === "mrt" || pin.mode === "arl" || pin.mode === "srt") {
          transport.add(pin.mode);
        } else if (pin.mode === "rail" || pin.mode === "bus") {
          transport.add("other");
          if (!transportOther.trim()) transportOther = pin.mode === "bus" ? "รถประจำทาง" : "รถไฟ";
        }
      }

      return {
        ...current,
        transportPins: [...current.transportPins, ...fresh],
        transport: Array.from(transport),
        transportOther,
      };
    });
  };

  const removeTransportPin = (id: string) => {
    setDraft((current) => ({
      ...current,
      transportPins: current.transportPins.filter((pin) => pin.id !== id),
    }));
  };

  const toggleTransitSelection = (osmId: string) => {
    setSelectedTransitIds((current) =>
      current.includes(osmId) ? current.filter((id) => id !== osmId) : [...current, osmId],
    );
  };

  const focusTransit = (osmId: string) => {
    setTransitFocusRequest({ id: osmId, nonce: Date.now() });
  };

  const toggleSuggestionSelection = (osmId: string) => {
    setSelectedSuggestionIds((current) =>
      current.includes(osmId) ? current.filter((id) => id !== osmId) : [...current, osmId],
    );
  };

  const focusSuggestion = (osmId: string) => {
    setFocusRequest({ id: osmId, nonce: Date.now() });
  };

  const visibleSuggestions = onlySelectedSuggestions
    ? suggestions.filter((item) => selectedSuggestionIds.includes(item.osmId))
    : suggestions;

  return (
    <div className="stack">
      <div className="page-heading">
        <a className="back-link" href="#/">
          <Icon name="arrow-left" size={15} />
          กลับรายการ
        </a>
        <h1>{isEdit ? "แก้ไขทรัพย์ที่กำลังพิจารณา" : "เพิ่มทรัพย์ที่กำลังพิจารณา"}</h1>
        <p>บันทึกเฉพาะสิ่งที่คุณเห็นและอ่าน เวอร์ชันนี้ยังไม่มีการคำนวณผลตอบแทน</p>
      </div>

      <form id="candidate-form" className="edit-form" onSubmit={handleSubmit} noValidate>
        <div className="edit-layout">
          <div className="edit-column edit-column--location card form-card">
            <section className="location-part" id="location-section">
          <header className="form-card-head">
            <span className="step">01</span>
            <div>
              <h2>ทำเล</h2>
              <p>เริ่มจากตำแหน่งก่อน ถ้าไม่มีแหล่งงานในระยะ 1–2 กม. ก็หยุดตรวจได้เลย</p>
            </div>
          </header>
          <div className="form-body">
            <LocationPicker
              latitude={draft.latitude}
              longitude={draft.longitude}
              jobSourcePins={draft.jobSourcePins}
              suggestions={visibleSuggestions}
              selectedSuggestionIds={selectedSuggestionIds}
              hoveredSuggestionId={hoveredSuggestionId}
              focusRequest={focusRequest}
              onToggleSuggestion={toggleSuggestionSelection}
              transportPins={draft.transportPins}
              transitSuggestions={transitSuggestions}
              selectedTransitIds={selectedTransitIds}
              hoveredTransitId={hoveredTransitId}
              focusTransitRequest={transitFocusRequest}
              onToggleTransitSuggestion={toggleTransitSelection}
              onChange={(latitude, longitude) => setDraft((current) => ({ ...current, latitude, longitude }))}
            />

            <JobSourceFinder
              latitude={draft.latitude}
              longitude={draft.longitude}
              pins={draft.jobSourcePins}
              suggestions={suggestions}
              setSuggestions={setSuggestions}
              selected={selectedSuggestionIds}
              setSelected={setSelectedSuggestionIds}
              onlySelected={onlySelectedSuggestions}
              setOnlySelected={setOnlySelectedSuggestions}
              onHoverSuggestion={setHoveredSuggestionId}
              onFocusSuggestion={focusSuggestion}
              onAdd={addJobSourcePins}
              onRemove={removeJobSourcePin}
              transportPins={draft.transportPins}
              transitSuggestions={transitSuggestions}
              setTransitSuggestions={setTransitSuggestions}
              selectedTransitIds={selectedTransitIds}
              setSelectedTransitIds={setSelectedTransitIds}
              onHoverTransitSuggestion={setHoveredTransitId}
              onFocusTransitSuggestion={focusTransit}
              onAddTransportPins={addTransportPins}
              onRemoveTransportPin={removeTransportPin}
            />

          </div>
        </section>

          </div>

          <div className="edit-column edit-column--details">
            <section className="card form-card" id="property-info">
          <header className="form-card-head">
            <span className="step">02</span>
            <div>
              <h2>ข้อมูลทรัพย์</h2>
              <p>ข้อเท็จจริงจากประกาศหรือจากการไปดูจริง</p>
            </div>
          </header>
          <div className="form-body">
            <div className="property-identity">
              <div className="field">
                <label className="field-label" htmlFor="candidate-name">
                  ชื่อทรัพย์ / โครงการ <span className="required-mark">*</span>
                </label>
                <input
                  id="candidate-name"
                  className="input"
                  type="text"
                  value={draft.name}
                  onChange={(event) => set("name", event.target.value)}
                  placeholder="เช่น คอนโด 1 นอน · อ่อนนุช"
                  autoComplete="off"
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="candidate-area">
                  ทำเล / เขต
                </label>
                <input
                  id="candidate-area"
                  className="input"
                  type="text"
                  value={draft.area}
                  onChange={(event) => set("area", event.target.value)}
                  placeholder="เช่น อ่อนนุช, กรุงเทพฯ"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="candidate-url">
                ลิงก์ประกาศ
              </label>
              <input
                id="candidate-url"
                className="input"
                type="url"
                value={draft.listingUrl}
                onChange={(event) => set("listingUrl", event.target.value)}
                placeholder="https://..."
                autoComplete="off"
              />
              <p className="field-hint">ไม่บังคับ ใส่ลิงก์ประกาศที่คุณกำลังดูอยู่เพื่อกลับมาเปิดดูได้</p>
            </div>

            <div className="grid-2">
              <div className="field">
                <label className="field-label" htmlFor="candidate-price">
                  ราคาที่ประกาศ (บาท)
                </label>
                <ThousandsInput
                  id="candidate-price"
                  className="input"
                  value={draft.price}
                  onValueChange={(value) => set("price", value)}
                  placeholder="เช่น 2,900,000"
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="candidate-rent">
                  ค่าเช่าที่ประกาศ (บาท/เดือน)
                </label>
                <ThousandsInput
                  id="candidate-rent"
                  className="input"
                  value={draft.rent}
                  onValueChange={(value) => set("rent", value)}
                  placeholder="เช่น 15,500"
                />
              </div>
            </div>
            <p className="field-hint">ราคาและค่าเช่าที่ประกาศเป็นข้อมูลประกอบเท่านั้น ยังไม่ถูกนำไปคำนวณใด ๆ</p>
          </div>
        </section>

        <section className="card form-card" id="status-save">
          <header className="form-card-head">
            <span className="step">03</span>
            <div>
              <h2>สถานะและบันทึก</h2>
              <p>คุณเลือกเองจากสิ่งที่อ่านและเห็น แอปไม่ได้ให้คะแนนอัตโนมัติ</p>
            </div>
          </header>
          <div className="form-body">
            <fieldset className="fieldset">
              <legend className="field-label">สถานะการพิจารณา</legend>
              <div className="status-options">
                {STATUS_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className={`status-option status-option--${option.value} ${
                      draft.status === option.value ? "is-checked" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="status"
                      value={option.value}
                      checked={draft.status === option.value}
                      onChange={() => set("status", option.value as CandidateStatus)}
                    />
                    <span className="status-option-text">
                      <strong>{option.label}</strong>
                      <span>{option.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {error && (
              <p className="form-error" id="form-error" role="alert">
                <Icon name="alert" size={16} />
                {error}
              </p>
            )}

            <div className="form-actions" id="form-actions">
              <button type="submit" className="btn btn--primary" disabled={saving}>
                <Icon name="check" size={16} />
                {saving ? "กำลังบันทึก..." : isEdit ? "บันทึกการแก้ไข" : "เพิ่มเข้าทะเบียนพิจารณา"}
              </button>
              <a className="btn btn--ghost" href="#/">
                ยกเลิก
              </a>
              {isEdit && (
                <button
                  type="button"
                  className="btn btn--ghost btn--danger-text push-right"
                  onClick={() => {
                    if (window.confirm(`ลบ “${draft.name}” ออกจากรายการหรือไม่?`)) onDelete(draft.id);
                  }}
                >
                  <Icon name="trash" size={15} />
                  ลบทรัพย์นี้
                </button>
              )}
            </div>
          </div>
        </section>
          </div>
        </div>
      </form>

      <div className={`edit-save-bar ${showSaveBar ? "is-visible" : ""}`}>
        <button type="submit" form="candidate-form" className="btn btn--primary" disabled={saving}>
          <Icon name="check" size={16} />
          {saving ? "กำลังบันทึก..." : "บันทึก"}
        </button>
      </div>
    </div>
  );
}
