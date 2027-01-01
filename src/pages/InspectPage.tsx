import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icon";
import { ThousandsInput } from "../components/ThousandsInput";
import type { Candidate } from "../lib/model";
import {
  INSPECTION_CHECK_OPTIONS,
  INSPECTION_SECTIONS,
  INFORMATION_SOURCE_OPTIONS,
  createInspectionRoom,
  createOtherIncome,
  emptyCheckResult,
  getCheckResult,
  type FieldInspection,
  type InspectionCheckResult,
  type InspectionCheckStatus,
  type InspectionPhoto,
  type InspectionRoomType,
  type OtherMonthlyIncome,
} from "../lib/inspection";
import {
  cloudErrorMessage,
  deleteInspectionPhoto,
  listInspectionPhotos,
  uploadInspectionPhoto,
} from "../lib/cloud";

function parseCount(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null;
}

function nowIso(): string {
  return new Date().toISOString();
}

interface PhotoStripProps {
  itemKey: string;
  label: string;
  photos: InspectionPhoto[];
  uploading: number;
  onUpload: (itemKey: string, files: File[]) => void;
  onDelete: (photo: InspectionPhoto) => void;
}

function PhotoStrip({ itemKey, label, photos, uploading, onUpload, onDelete }: PhotoStripProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="inspection-photos">
      {photos.length > 0 && (
        <div className="inspection-photo-grid">
          {photos.map((photo, index) => (
            <div className="inspection-photo" key={photo.id}>
              <a href={photo.url} target="_blank" rel="noopener noreferrer" aria-label={`เปิดรูป ${label} รูปที่ ${index + 1}`}>
                <img src={photo.thumbUrl ?? photo.url} alt={`${label} รูปที่ ${index + 1}`} loading="lazy" />
              </a>
              <button
                type="button"
                className="inspection-photo-remove"
                aria-label={`ลบรูป ${label} รูปที่ ${index + 1}`}
                onClick={() => onDelete(photo)}
              >
                <Icon name="close" size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
      {uploading > 0 && <span className="inspection-photo-uploading">กำลังอัปโหลด {uploading} รูป...</span>}
      <button
        type="button"
        className="btn btn--ghost btn--sm inspection-photo-add"
        onClick={() => inputRef.current?.click()}
        disabled={uploading > 0}
      >
        <Icon name="plus" size={14} />
        {photos.length === 0 ? "เพิ่มรูป" : "เพิ่มรูปอีก"}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="visually-hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length > 0) onUpload(itemKey, files);
        }}
      />
    </div>
  );
}

interface InspectPageProps {
  candidate: Candidate;
  userId: string;
  onSave: (candidate: Candidate) => Promise<void>;
}

export function InspectPage({ candidate, userId, onSave }: InspectPageProps) {
  const [draft, setDraft] = useState<Candidate>(candidate);
  const latestRef = useRef(candidate);
  const onSaveRef = useRef(onSave);
  const saveTimerRef = useRef<number | null>(null);
  const saveInFlightRef = useRef(false);
  const pendingSaveRef = useRef(false);

  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState("");
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});

  const [photos, setPhotos] = useState<InspectionPhoto[]>([]);
  const [photosLoading, setPhotosLoading] = useState(true);
  const [photoError, setPhotoError] = useState("");
  const [uploadingCounts, setUploadingCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  useEffect(() => {
    let cancelled = false;
    setPhotosLoading(true);
    listInspectionPhotos(candidate.id)
      .then((rows) => {
        if (!cancelled) setPhotos(rows);
      })
      .catch((error: unknown) => {
        if (!cancelled) setPhotoError(cloudErrorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setPhotosLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [candidate.id]);

  async function performSave(): Promise<void> {
    if (saveInFlightRef.current) {
      pendingSaveRef.current = true;
      return;
    }
    saveInFlightRef.current = true;
    try {
      do {
        pendingSaveRef.current = false;
        const snapshot = latestRef.current;
        setSaveStatus("saving");
        setSaveError("");
        try {
          await onSaveRef.current(snapshot);
          setSaveStatus("saved");
        } catch (error) {
          setSaveStatus("error");
          setSaveError(cloudErrorMessage(error));
          break;
        }
      } while (pendingSaveRef.current);
    } finally {
      saveInFlightRef.current = false;
    }
  }

  function scheduleSave(): void {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void performSave();
    }, 700);
  }

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        void onSaveRef.current(latestRef.current).catch(() => undefined);
      }
    };
  }, []);

  function updateInspection(updater: (current: FieldInspection) => FieldInspection): void {
    const current = latestRef.current;
    const next: Candidate = {
      ...current,
      inspection: { ...updater(current.inspection), updatedAt: nowIso() },
    };
    latestRef.current = next;
    setDraft(next);
    scheduleSave();
  }

  function updateRoom(id: string, patch: Partial<InspectionRoomType>): void {
    updateInspection((current) => ({
      ...current,
      rooms: current.rooms.map((room) => (room.id === id ? { ...room, ...patch } : room)),
    }));
  }

  function updateIncome(id: string, patch: Partial<OtherMonthlyIncome>): void {
    updateInspection((current) => ({
      ...current,
      otherIncome: current.otherIncome.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }

  function updateCheck(itemId: string, patch: Partial<InspectionCheckResult>): void {
    updateInspection((current) => ({
      ...current,
      checks: { ...current.checks, [itemId]: { ...(current.checks[itemId] ?? emptyCheckResult()), ...patch } },
    }));
  }

  async function refreshPhotos(): Promise<void> {
    const next = await listInspectionPhotos(candidate.id);
    setPhotos(next);
  }

  async function handleUploadPhotos(itemKey: string, files: File[]): Promise<void> {
    setPhotoError("");
    setUploadingCounts((current) => ({ ...current, [itemKey]: (current[itemKey] ?? 0) + files.length }));
    let failed = 0;
    let lastError = "";
    for (const file of files) {
      try {
        await uploadInspectionPhoto(userId, candidate.id, itemKey, file);
      } catch (error) {
        failed += 1;
        lastError = cloudErrorMessage(error);
      }
      setUploadingCounts((current) => {
        const next = { ...current };
        const remaining = (next[itemKey] ?? 1) - 1;
        if (remaining > 0) next[itemKey] = remaining;
        else delete next[itemKey];
        return next;
      });
    }
    try {
      await refreshPhotos();
    } catch (error) {
      setPhotoError(cloudErrorMessage(error));
    }
    if (failed > 0) setPhotoError(`อัปโหลดรูปไม่สำเร็จ ${failed} ไฟล์: ${lastError}`);
  }

  async function handleDeletePhoto(photo: InspectionPhoto): Promise<void> {
    if (!window.confirm("ลบรูปนี้ออกจากรายการสำรวจหรือไม่?")) return;
    setPhotoError("");
    try {
      await deleteInspectionPhoto(photo);
      setPhotos((current) => current.filter((item) => item.id !== photo.id));
    } catch (error) {
      setPhotoError(cloudErrorMessage(error));
    }
  }

  const allItems = INSPECTION_SECTIONS.flatMap((section) => section.groups.flatMap((group) => group.items));
  const checkedCount = allItems.filter((item) => getCheckResult(draft.inspection, item.id).status !== "unchecked").length;
  const issueCount = allItems.filter((item) => getCheckResult(draft.inspection, item.id).status === "issue").length;

  function photosFor(itemKey: string): InspectionPhoto[] {
    return photos.filter((photo) => photo.itemKey === itemKey);
  }

  const saveLabel =
    saveStatus === "saving"
      ? "กำลังบันทึก..."
      : saveStatus === "saved"
        ? "บันทึกแล้ว"
        : saveStatus === "error"
          ? "บันทึกไม่สำเร็จ"
          : "บันทึกอัตโนมัติ";

  return (
    <div className="inspection-page">
      <div className="page-heading inspection-heading">
        <a className="back-link" href="#/">
          <Icon name="arrow-left" size={15} />
          กลับรายการ
        </a>
        <div className="inspection-title-row">
          <div>
            <h1>สำรวจหน้างาน</h1>
            <p>
              {draft.name}
              {draft.area ? ` · ${draft.area}` : ""}
            </p>
          </div>
          <a className="btn btn--ghost btn--sm" href={`#/edit/${encodeURIComponent(draft.id)}`}>
            <Icon name="edit" size={14} />
            แก้ไขข้อมูลทรัพย์
          </a>
        </div>
        <div className="inspection-save-row" role="status" aria-live="polite">
          <span className={`inspection-save-state inspection-save-state--${saveStatus}`}>{saveLabel}</span>
          {saveStatus === "error" && (
            <>
              <span className="inspection-save-error">{saveError}</span>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => void performSave()}>
                ลองอีกครั้ง
              </button>
            </>
          )}
        </div>
      </div>

      <div className="inspection-layout">
        <section className="card inspection-income" aria-labelledby="income-heading">
          <header className="form-card-head">
            <span className="step">01</span>
            <div>
              <h2 id="income-heading">รายได้ปัจจุบัน</h2>
              <p>ข้อมูลจริงจากการไปดูหน้างานและการสอบถามหลายแหล่ง</p>
            </div>
          </header>
          <div className="form-body">
            <div className="inspection-subhead">
              <div>
                <h3>ประเภทห้องและค่าเช่า</h3>
                <p>จำนวนห้อง ค่าเช่าต่อเดือน และจำนวนห้องที่มีผู้เช่าอยู่</p>
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() =>
                  updateInspection((current) => ({ ...current, rooms: [...current.rooms, createInspectionRoom()] }))
                }
              >
                <Icon name="plus" size={14} />
                เพิ่มประเภทห้อง
              </button>
            </div>

            {draft.inspection.rooms.length === 0 ? (
              <p className="inspection-empty">ยังไม่มีประเภทห้อง เพิ่มแถวแรกเพื่อเริ่มบันทึก</p>
            ) : (
              <div className="inspection-rows">
                {draft.inspection.rooms.map((room, index) => (
                  <div className="inspection-room-row" key={room.id}>
                    <div className="inspection-row-number">ห้องแบบที่ {index + 1}</div>
                    <div className="field inspection-room-label">
                      <label className="field-label" htmlFor={`room-label-${room.id}`}>ประเภท / แบบห้อง</label>
                      <input
                        id={`room-label-${room.id}`}
                        className="input"
                        type="text"
                        value={room.label}
                        onChange={(event) => updateRoom(room.id, { label: event.target.value })}
                        placeholder="เช่น สตูดิโอ / 1 ห้องนอน"
                      />
                    </div>
                    <div className="inspection-row-fields">
                      <div className="field">
                        <label className="field-label" htmlFor={`room-count-${room.id}`}>จำนวนห้องทั้งหมด</label>
                        <input
                          id={`room-count-${room.id}`}
                          className="input"
                          type="number"
                          min={0}
                          step={1}
                          inputMode="numeric"
                          value={room.roomCount ?? ""}
                          onChange={(event) => updateRoom(room.id, { roomCount: parseCount(event.target.value) })}
                          placeholder="เช่น 6"
                        />
                      </div>
                      <div className="field">
                        <label className="field-label" htmlFor={`room-rent-${room.id}`}>ค่าเช่า / ห้อง / เดือน (บาท)</label>
                        <ThousandsInput
                          id={`room-rent-${room.id}`}
                          className="input"
                          value={room.rentPerMonth}
                          onValueChange={(value) => updateRoom(room.id, { rentPerMonth: value })}
                          placeholder="เช่น 8,500"
                        />
                      </div>
                      <div className="field">
                        <label className="field-label" htmlFor={`room-occupied-${room.id}`}>จำนวนห้องที่มีผู้เช่า</label>
                        <input
                          id={`room-occupied-${room.id}`}
                          className="input"
                          type="number"
                          min={0}
                          step={1}
                          inputMode="numeric"
                          value={room.occupiedRooms ?? ""}
                          onChange={(event) => updateRoom(room.id, { occupiedRooms: parseCount(event.target.value) })}
                          placeholder="เช่น 5"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn--ghost btn--danger-text btn--sm"
                      onClick={() => {
                        if (window.confirm("ลบประเภทห้องนี้หรือไม่?")) {
                          updateInspection((current) => ({
                            ...current,
                            rooms: current.rooms.filter((item) => item.id !== room.id),
                          }));
                        }
                      }}
                    >
                      <Icon name="trash" size={14} />
                      ลบประเภทห้อง
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="inspection-subhead">
              <div>
                <h3>รายได้อื่น</h3>
                <p>เช่น ตู้กดน้ำหยอดเหรียญ เครื่องซักผ้าหยอดเหรียญ</p>
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() =>
                  updateInspection((current) => ({
                    ...current,
                    otherIncome: [...current.otherIncome, createOtherIncome()],
                  }))
                }
              >
                <Icon name="plus" size={14} />
                เพิ่มรายได้อื่น
              </button>
            </div>

            {draft.inspection.otherIncome.length === 0 ? (
              <p className="inspection-empty">ถ้ามีรายได้อย่างอื่นนอกจากค่าเช่า เพิ่มรายการที่นี่</p>
            ) : (
              <div className="inspection-rows">
                {draft.inspection.otherIncome.map((item, index) => (
                  <div className="inspection-income-row" key={item.id}>
                    <div className="inspection-row-number">รายการที่ {index + 1}</div>
                    <div className="inspection-income-fields">
                      <div className="field">
                        <label className="field-label" htmlFor={`income-label-${item.id}`}>รายการ</label>
                        <input
                          id={`income-label-${item.id}`}
                          className="input"
                          type="text"
                          value={item.label}
                          onChange={(event) => updateIncome(item.id, { label: event.target.value })}
                          placeholder="เช่น ตู้กดน้ำ / เครื่องซักผ้า"
                        />
                      </div>
                      <div className="field">
                        <label className="field-label" htmlFor={`income-amount-${item.id}`}>จำนวนเงิน / เดือน (บาท)</label>
                        <ThousandsInput
                          id={`income-amount-${item.id}`}
                          className="input"
                          value={item.amountPerMonth}
                          onValueChange={(value) => updateIncome(item.id, { amountPerMonth: value })}
                          placeholder="ถ้าทราบ เช่น 1,500"
                        />
                      </div>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor={`income-note-${item.id}`}>หมายเหตุ</label>
                      <input
                        id={`income-note-${item.id}`}
                        className="input"
                        type="text"
                        value={item.note}
                        onChange={(event) => updateIncome(item.id, { note: event.target.value })}
                        placeholder="เช่น เก็บเงินได้ทุกเดือน / ยังไม่ได้ถามจำนวน"
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn--ghost btn--danger-text btn--sm"
                      onClick={() => {
                        if (window.confirm("ลบรายได้อื่นรายการนี้หรือไม่?")) {
                          updateInspection((current) => ({
                            ...current,
                            otherIncome: current.otherIncome.filter((income) => income.id !== item.id),
                          }));
                        }
                      }}
                    >
                      <Icon name="trash" size={14} />
                      ลบรายการ
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="inspection-subhead">
              <div>
                <h3>แหล่งข้อมูลที่ใช้</h3>
                <p>เลือกได้หลายแหล่ง ข้อมูลจากหลายที่ช่วยให้ตัวเลขเชื่อถือได้มากขึ้น</p>
              </div>
            </div>
            <div className="check-grid inspection-source-grid">
              {INFORMATION_SOURCE_OPTIONS.map((option) => {
                const checked = draft.inspection.infoSources.includes(option.id);
                return (
                  <label key={option.id} className={`check-card ${checked ? "is-checked" : ""}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        updateInspection((current) => ({
                          ...current,
                          infoSources: checked
                            ? current.infoSources.filter((item) => item !== option.id)
                            : [...current.infoSources, option.id],
                        }))
                      }
                    />
                    <span>{option.label}</span>
                  </label>
                );
              })}
            </div>

            <div className="inspection-photo-section">
              <h3>รูปประกอบรายได้</h3>
              <p className="field-hint">เช่น ป้ายประกาศให้เช่า ห้องพัก หรือมิเตอร์</p>
              <PhotoStrip
                itemKey="income"
                label="รายได้ปัจจุบัน"
                photos={photosFor("income")}
                uploading={uploadingCounts.income ?? 0}
                onUpload={(key, files) => void handleUploadPhotos(key, files)}
                onDelete={(photo) => void handleDeletePhoto(photo)}
              />
            </div>
          </div>
        </section>

        <section className="card inspection-condition" aria-labelledby="condition-heading">
          <header className="form-card-head">
            <span className="step">02</span>
            <div>
              <h2 id="condition-heading">สภาพสินทรัพย์</h2>
              <p>เก็บสิ่งที่เห็นจริงตอนตรวจ แต่ละรายการมีหมายเหตุและรูปแนบได้</p>
            </div>
          </header>
          <div className="form-body">
            <div className="inspection-progress">
              ตรวจแล้ว {checkedCount} จาก {allItems.length} รายการ
              {issueCount > 0 ? ` · พบปัญหา ${issueCount} รายการ` : ""}
            </div>

            {(photosLoading || photoError) && (
              <div className="inspection-photo-status">
                {photosLoading && <span>กำลังโหลดรูป...</span>}
                {photoError && (
                  <span className="inspection-photo-error" role="alert">
                    {photoError}
                    <button type="button" className="link-btn" onClick={() => void refreshPhotos()}>
                      ลองโหลดใหม่
                    </button>
                  </span>
                )}
              </div>
            )}

            {INSPECTION_SECTIONS.map((section) => (
              <div className="inspection-checklist-section" key={section.id}>
                <div className="inspection-section-head">
                  <h3>{section.title}</h3>
                  {section.note && <p className="field-hint">{section.note}</p>}
                </div>

                {section.groups.map((group) => (
                  <div className="inspection-checklist-group" key={group.id}>
                    <h4>{group.title}</h4>
                    <div className="inspection-items">
                      {group.items.map((item) => {
                        const result = getCheckResult(draft.inspection, item.id);
                        const hasNote = result.note.trim().length > 0;
                        const showNote = openNotes[item.id] || result.status === "issue" || hasNote;
                        return (
                          <div className={`inspection-item inspection-item--${result.status}`} key={item.id}>
                            <div className="inspection-item-top">
                              <p>{item.label}</p>
                              <div className="inspection-status-options" role="group" aria-label={item.label}>
                                {INSPECTION_CHECK_OPTIONS.map((option) => (
                                  <button
                                    type="button"
                                    key={option.value}
                                    className={`inspection-status-btn inspection-status-btn--${option.value} ${
                                      result.status === option.value ? "is-checked" : ""
                                    }`}
                                    aria-pressed={result.status === option.value}
                                    onClick={() =>
                                      updateCheck(item.id, {
                                        status: option.value as InspectionCheckStatus,
                                      })
                                    }
                                  >
                                    {option.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="inspection-item-tools">
                              <PhotoStrip
                                itemKey={item.id}
                                label={item.label}
                                photos={photosFor(item.id)}
                                uploading={uploadingCounts[item.id] ?? 0}
                                onUpload={(key, files) => void handleUploadPhotos(key, files)}
                                onDelete={(photo) => void handleDeletePhoto(photo)}
                              />
                              {!showNote && (
                                <button
                                  type="button"
                                  className="link-btn"
                                  onClick={() => setOpenNotes((current) => ({ ...current, [item.id]: true }))}
                                >
                                  เพิ่มหมายเหตุ
                                </button>
                              )}
                            </div>

                            {showNote && (
                              <textarea
                                className="input textarea inspection-note"
                                rows={2}
                                aria-label={`หมายเหตุ: ${item.label}`}
                                value={result.note}
                                onChange={(event) => updateCheck(item.id, { note: event.target.value })}
                                placeholder="บันทึกสิ่งที่พบหรือสิ่งที่ต้องถามเพิ่ม"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
