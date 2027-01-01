import { useRef, useState } from "react";
import type { Settings } from "../lib/types";
import { clearState, parseImportedState, serializeState, storageAvailable } from "../lib/storage";
import { useApp } from "../state/AppContext";
import { Callout, Card, NumberField, PercentField, ProgressBar } from "../components/ui";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { formatDate, formatNumber } from "../lib/format";

export function SettingsPage() {
  const { state, dispatch, savedAt, persistError } = useApp();
  const notify = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const set = <K extends keyof Settings>(key: K) => (value: Settings[K]) => dispatch({ type: "settings", patch: { [key]: value } });
  const storageOk = storageAvailable();
  const samples = state.deals.filter((deal) => deal.isSample);

  const exportData = () => {
    try {
      const blob = new Blob([serializeState(state)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `sethee-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      notify("ดาวน์โหลดไฟล์สำรองแล้ว", "good");
    } catch {
      notify("สร้างไฟล์สำรองไม่สำเร็จ", "warn");
    }
  };

  const importData = async (file: File) => {
    setImportError(null);
    try {
      const text = await file.text();
      const next = parseImportedState(text);
      if (!window.confirm(`นำเข้าข้อมูล ${next.deals.length} ดีล? ข้อมูลปัจจุบันจะถูกแทนที่`)) return;
      dispatch({ type: "replace", state: next });
      notify(`นำเข้าข้อมูล ${next.deals.length} ดีลแล้ว`, "good");
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "นำเข้าไม่สำเร็จ");
    }
  };

  const resetAll = () => {
    if (!window.confirm("ลบข้อมูลทั้งหมด (ดีล ค่าเริ่มต้น และความคืบหน้า) หรือไม่? การลบไม่สามารถย้อนกลับได้")) return;
    clearState();
    dispatch({ type: "reset" });
    notify("ล้างข้อมูลทั้งหมดแล้ว");
  };

  const usedPercent = Math.min(100, (JSON.stringify(state).length / (5 * 1024 * 1024)) * 100);

  return (
    <div className="stack">
      <div className="settings-grid">
        <Card title="ค่าเริ่มต้นของดีลใหม่" subtitle="ใช้เป็นจุดตั้งต้นเท่านั้น ดีลที่มีอยู่แล้วจะไม่เปลี่ยนตาม" icon="calculator">
          <div className="grid-2">
            <PercentField label="อัตราห้องว่าง" value={state.settings.defaultVacancyPct} onChange={set("defaultVacancyPct")} max={40} />
            <PercentField label="เงินดาวน์" value={state.settings.defaultDownPaymentPct} onChange={set("defaultDownPaymentPct")} max={100} />
            <PercentField label="ดอกเบี้ยเงินกู้" value={state.settings.defaultInterestRatePct} onChange={set("defaultInterestRatePct")} max={20} />
            <NumberField label="ระยะเวลากู้" value={state.settings.defaultLoanTermYears} onChange={set("defaultLoanTermYears")} suffix="ปี" min={1} max={40} />
            <NumberField label="ระยะเวลาถือครอง" value={state.settings.defaultHoldYears} onChange={set("defaultHoldYears")} suffix="ปี" min={1} max={40} />
            <PercentField label="การเติบโตของค่าเช่า" value={state.settings.defaultRentGrowthPct} onChange={set("defaultRentGrowthPct")} max={20} />
            <PercentField label="การเติบโตของค่าใช้จ่าย" value={state.settings.defaultOpexGrowthPct} onChange={set("defaultOpexGrowthPct")} max={20} />
            <PercentField label="การเพิ่มขึ้นของราคาทรัพย์" value={state.settings.defaultAppreciationPct} onChange={set("defaultAppreciationPct")} max={20} />
            <PercentField label="ค่าใช้จ่ายตอนขาย" value={state.settings.defaultSellingCostPct} onChange={set("defaultSellingCostPct")} max={15} />
          </div>
        </Card>

        <div className="stack">
          <Card title="ข้อมูลของคุณ" subtitle="เก็บในเบราว์เซอร์เครื่องนี้เท่านั้น ไม่มีการส่งออกไปที่ใด" icon="shield">
            {!storageOk && (
              <Callout tone="warn" title="เบราว์เซอร์นี้ไม่อนุญาตให้บันทึกข้อมูลถาวร">
                ข้อมูลจะหายเมื่อปิดหน้าเว็บ — แนะนำให้เปิดผ่าน localhost หรือใช้ Chrome/Edge และดาวน์โหลดไฟล์สำรองก่อนปิด
              </Callout>
            )}
            {persistError && <Callout tone="warn" title="บันทึกอัตโนมัติไม่สำเร็จ">พื้นที่เก็บข้อมูลอาจเต็ม ลองส่งออกไฟล์สำรองแล้วล้างข้อมูลเก่า</Callout>}

            <dl className="detail-list">
              <div>
                <dt>จำนวนดีล</dt>
                <dd className="num">{state.deals.length}</dd>
              </div>
              <div>
                <dt>พื้นที่ที่ใช้</dt>
                <dd className="num">{formatNumber(usedPercent, 1)}% ของ 5 MB</dd>
              </div>
              <div>
                <dt>บันทึกล่าสุด</dt>
                <dd>{savedAt ? savedAt.toLocaleTimeString("th-TH") : "—"}</dd>
              </div>
              <div>
                <dt>อัปเดตข้อมูล</dt>
                <dd>{formatDate(state.updatedAt)}</dd>
              </div>
            </dl>
            <ProgressBar value={usedPercent} />

            <div className="settings-actions">
              <button type="button" className="btn btn--primary" onClick={exportData}>
                <Icon name="download" size={16} />
                ดาวน์โหลดไฟล์สำรอง
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => fileRef.current?.click()}>
                <Icon name="upload" size={16} />
                นำเข้าข้อมูล
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="visually-hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void importData(file);
                  event.target.value = "";
                }}
              />
            </div>
            {importError && (
              <p className="form-error" role="alert">
                {importError}
              </p>
            )}
            <p className="muted small">ไฟล์สำรองเป็น JSON ที่อ่านได้ เก็บไว้ในที่ปลอดภัย และสำรองก่อนอัปเดตแอปทุกครั้ง</p>
          </Card>

          <Card title="ดีลตัวอย่าง" subtitle={`มีอยู่ ${samples.length} รายการ`} icon="sparkles">
            <p className="muted small">ดีลตัวอย่างใช้สาธิตการทำงาน ตัวเลขไม่ใช่ข้อมูลตลาดจริง คุณลบได้ตลอดเวลา</p>
            <div className="settings-actions">
              <button type="button" className="btn btn--ghost" onClick={() => dispatch({ type: "seed" })} disabled={samples.length >= 2}>
                <Icon name="plus" size={16} />
                เพิ่มดีลตัวอย่าง
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--danger-text"
                disabled={samples.length === 0}
                onClick={() => {
                  if (!window.confirm("ลบดีลตัวอย่างทั้งหมดหรือไม่?")) return;
                  samples.forEach((deal) => dispatch({ type: "delete", id: deal.id }));
                  notify("ลบดีลตัวอย่างแล้ว");
                }}
              >
                <Icon name="trash" size={16} />
                ลบดีลตัวอย่าง
              </button>
            </div>
          </Card>

          <Card title="รีเซ็ตทั้งหมด" icon="alert">
            <p className="muted small">
              ลบดีลทั้งหมด ความคืบหน้า และค่าเริ่มต้นที่แก้ไขไว้ ควรดาวน์โหลดไฟล์สำรองก่อนทุกครั้ง
            </p>
            <button type="button" className="btn btn--danger" onClick={resetAll}>
              <Icon name="trash" size={16} />
              ลบข้อมูลทั้งหมด
            </button>
          </Card>
        </div>
      </div>

      <Card title="เกี่ยวกับเศรษฐี Deal Desk" icon="dice">
        <div className="about-grid">
          <div>
            <h4>แอปนี้คืออะไร</h4>
            <p>
              เครื่องมือวิเคราะห์ดีลอสังหาริมทรัพย์เพื่อการลงทุนแบบ buy-to-let สำหรับตลาดไทย คำนวณกระแสเงินสด ภาษี
              และผลตอบแทนจากสมมติฐานที่คุณกำหนด พร้อมเช็กลิสต์ตรวจทรัพย์และแผนลงมือ 90 วัน
            </p>
          </div>
          <div>
            <h4>สิ่งที่ไม่ใช่</h4>
            <p>
              ไม่ใช่แอปประกาศขาย/เช่าอสังหาฯ ไม่ใช่บริการประเมินราคา และไม่ใช่คำแนะนำการลงทุนหรือภาษีเฉพาะบุคคล
              ตัวเลขทั้งหมดเป็นการประมาณการจากข้อมูลที่คุณป้อน
            </p>
          </div>
          <div>
            <h4>ความเป็นส่วนตัว (PDPA)</h4>
            <p>
              ข้อมูลทั้งหมดถูกเก็บใน localStorage ของเบราว์เซอร์คุณ ไม่มีเซิร์ฟเวอร์ ไม่มีการวิเคราะห์พฤติกรรม
              และไม่มีการส่งข้อมูลออกนอกเครื่อง คุณสามารถส่งออกหรือลบข้อมูลได้ทุกเมื่อจากหน้านี้
            </p>
          </div>
          <div>
            <h4>เวอร์ชัน</h4>
            <p>
              v0.1.0 · โมเดลภาษีอ้างอิงอัตราปี 2567–2570 (ตรวจสอบล่าสุด ม.ค. 2570) · ควรตรวจสอบอัตราล่าสุดกับกรมสรรพากรและกรมที่ดินก่อนใช้ตัดสินใจ
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
