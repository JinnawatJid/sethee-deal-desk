import { useEffect, useMemo, useState } from "react";
import type { Deal, DealInputs } from "../lib/types";
import { computeDeal } from "../lib/finance";
import { createDefaultDeal, uid } from "../lib/defaults";
import { formatPct, formatTHB, formatDate } from "../lib/format";
import { navigate, type Route } from "../lib/router";
import { useApp } from "../state/AppContext";
import { DealForm } from "../components/DealForm";
import { ResultPanel } from "../components/ResultPanel";
import { AmortizationSection, AssumptionsCard, ProjectionSection, SensitivitySection, StressSection, type DetailTab } from "../components/DealSections";
import { Badge, EmptyState } from "../components/ui";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";

const TYPE_LABEL: Record<Deal["propertyType"], string> = {
  condo: "คอนโดมิเนียม",
  house: "บ้านเดี่ยว",
  townhouse: "ทาวน์เฮาส์",
  other: "อสังหาฯ อื่น",
};

const TABS: Array<{ id: DetailTab; label: string }> = [
  { id: "projection", label: "กระแสเงินสด 10 ปี" },
  { id: "amortization", label: "ตารางผ่อน" },
  { id: "sensitivity", label: "ความอ่อนไหว" },
  { id: "stress", label: "ความเสี่ยง" },
];

export function AnalyzerPage({ route }: { route: Extract<Route, { name: "deal" }> }) {
  const { state, getDeal, updateDeal, dispatch } = useApp();
  const notify = useToast();
  const existing = route.id !== "new" ? getDeal(route.id) : undefined;
  const [draft, setDraft] = useState<Deal>(() => existing ?? createDefaultDeal(state.settings));
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<DetailTab>("projection");

  useEffect(() => {
    if (route.id === "new") {
      setDraft(createDefaultDeal(state.settings));
      setDirty(false);
      setSaved(false);
      setNotFound(false);
      return;
    }
    const found = getDeal(route.id);
    if (found) {
      setDraft(found);
      setDirty(false);
      setSaved(false);
      setNotFound(false);
    } else {
      setNotFound(true);
    }
    // Only re-initialise when the route changes, not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.id]);

  const result = useMemo(() => computeDeal(draft), [draft]);

  const patch = (changes: Partial<DealInputs>) => {
    setDraft((current) => ({ ...current, ...changes }));
    setDirty(true);
    setSaved(false);
  };

  const handleSave = () => {
    const next: Deal = { ...draft, updatedAt: new Date().toISOString() };
    updateDeal(next);
    setDraft(next);
    setDirty(false);
    setSaved(true);
    notify(route.id === "new" ? "บันทึกดีลเข้าพอร์ตแล้ว" : "บันทึกการแก้ไขแล้ว", "good");
    if (route.id === "new") navigate(`/deal/${next.id}`);
  };

  const handleDuplicate = () => {
    const now = new Date().toISOString();
    const copy: Deal = {
      ...draft,
      id: uid(),
      name: `${draft.name} (สำเนา)`,
      isSample: false,
      createdAt: now,
      updatedAt: now,
    };
    updateDeal(copy);
    notify("สร้างสำเนาดีลแล้ว", "good");
    navigate(`/deal/${copy.id}`);
  };

  const handleDelete = () => {
    if (route.id === "new") {
      navigate("/dashboard");
      return;
    }
    if (!window.confirm("ต้องการลบดีลนี้หรือไม่? การลบไม่สามารถย้อนกลับได้")) return;
    dispatch({ type: "delete", id: draft.id });
    notify("ลบดีลแล้ว");
    navigate("/dashboard");
  };

  if (notFound) {
    return (
      <EmptyState
        icon="alert"
        title="ไม่พบดีลนี้"
        body="ดีลอาจถูกลบไปแล้ว หรือลิงก์ไม่ถูกต้อง"
        action={
          <button type="button" className="btn btn--primary" onClick={() => navigate("/dashboard")}>
            กลับหน้าภาพรวม
          </button>
        }
      />
    );
  }

  return (
    <div className="analyzer">
      <div className="deal-toolbar">
        <div className="deal-toolbar-main">
          <div className="deal-title-row">
            <h2>{draft.name}</h2>
            {draft.isSample && <Badge tone="gold">ตัวอย่าง</Badge>}
            {dirty && <span className="unsaved-dot" title="ยังไม่บันทึก" />}
          </div>
          <p className="deal-meta">
            {TYPE_LABEL[draft.propertyType]} · {draft.district || "ยังไม่ระบุทำเล"} · {draft.sizeSqm} ตร.ม. · {draft.bedrooms} ห้องนอน
            {route.id !== "new" && <> · แก้ไขล่าสุด {formatDate(draft.updatedAt)}</>}
          </p>
        </div>
        <div className="deal-toolbar-actions">
          <div className={`deal-score deal-score--${result.verdict.grade}`}>
            <span>คะแนนดีล</span>
            <strong className="num">{result.verdict.score}</strong>
          </div>
          <button type="button" className="btn btn--ghost btn--icon" onClick={handleDuplicate} title="ทำสำเนาดีล">
            <Icon name="copy" size={17} />
            <span className="btn-label">ทำสำเนา</span>
          </button>
          <button type="button" className="btn btn--ghost btn--icon" onClick={() => window.print()} title="พิมพ์รายงาน">
            <Icon name="print" size={17} />
            <span className="btn-label">พิมพ์</span>
          </button>
          <button type="button" className="btn btn--ghost btn--icon btn--danger-text" onClick={handleDelete} title="ลบดีล">
            <Icon name="trash" size={17} />
            <span className="btn-label">ลบ</span>
          </button>
        </div>
      </div>

      <div className="deal-layout">
        <div className="deal-form-col">
          <DealForm value={draft} onChange={patch} result={result} />
        </div>
        <aside className="deal-result-col" id="results">
          <ResultPanel result={result} onSave={handleSave} saved={saved && !dirty} isNew={route.id === "new"} />
        </aside>
      </div>

      <section className="deal-details" aria-label="รายละเอียดเพิ่มเติม">
        <div className="tabs" role="tablist" aria-label="มุมมองการวิเคราะห์">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`tab ${tab === item.id ? "is-active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="tab-panel" role="tabpanel">
          {tab === "projection" && <ProjectionSection result={result} />}
          {tab === "amortization" && <AmortizationSection deal={draft} result={result} />}
          {tab === "sensitivity" && <SensitivitySection deal={draft} />}
          {tab === "stress" && <StressSection result={result} />}
        </div>

        <AssumptionsCard deal={draft} result={result} />
      </section>

      <div className="mobile-deal-bar">
        <div>
          <span>เหลือ/เดือน</span>
          <strong className={`num ${result.metrics.monthlyAfterTaxCF < 0 ? "is-negative" : ""}`}>
            {formatTHB(result.metrics.monthlyAfterTaxCF, { sign: true })}
          </strong>
        </div>
        <div>
          <span>DSCR</span>
          <strong className="num">{result.metrics.dscr === null ? "—" : `${result.metrics.dscr.toFixed(2)}x`}</strong>
        </div>
        <div>
          <span>CoC</span>
          <strong className="num">{formatPct(result.metrics.cashOnCashPct)}</strong>
        </div>
        <button type="button" className="btn btn--primary" onClick={handleSave}>
          บันทึก
        </button>
      </div>
    </div>
  );
}
