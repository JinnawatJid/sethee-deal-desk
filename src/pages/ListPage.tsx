import { useMemo, useState } from "react";
import { Icon } from "../components/Icon";
import { MapView } from "../components/MapView";
import {
  describeSelections,
  formatBaht,
  formatKm,
  getStatusOption,
  hasCoordinates,
  isHttpUrl,
  JOB_SOURCE_OPTIONS,
  STATUS_OPTIONS,
  TRANSPORT_OPTIONS,
  type Candidate,
  type CandidateStatus,
} from "../lib/model";

type Filter = "all" | CandidateStatus;

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: "all", label: "ทั้งหมด" },
  ...STATUS_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
];

export function ListPage({ candidates, onDelete }: { candidates: Candidate[]; onDelete: (id: string) => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<"list" | "map">("list");

  const counts = useMemo(() => {
    const result: Record<Filter, number> = { all: candidates.length, considering: 0, passed: 0, unsure: 0, rejected: 0 };
    for (const candidate of candidates) result[candidate.status] += 1;
    return result;
  }, [candidates]);

  const filtered = filter === "all" ? candidates : candidates.filter((candidate) => candidate.status === filter);

  return (
    <div className="stack">
      <section className="hero">
        <div className="hero-copy">
          <span className="hero-eyebrow">กฎทอง ข้อ 1</span>
          <h1>ทรัพย์ที่กำลังพิจารณา</h1>
          <p>
            บันทึกทรัพย์ที่คุณกำลังดูอยู่ แล้วตรวจตามสิ่งที่อ่าน: พื้นที่ที่มีความต้องการเช่าสูง
            จากแหล่งงานในระยะ 1–2 กม. และการเดินทางที่สะดวก
          </p>
          <div className="hero-actions">
            <a className="btn btn--primary" href="#/new">
              <Icon name="plus" size={16} />
              เพิ่มทรัพย์ที่กำลังพิจารณา
            </a>
            <a className="btn btn--ghost" href="#/rules">
              <Icon name="book" size={16} />
              ดูกฎทอง 5 ประการ
            </a>
          </div>
        </div>

        <aside className="hero-note" aria-label="สรุปกฎทองข้อ 1">
          <span>สิ่งที่ต้องดู</span>
          <strong>
            แหล่งงาน 1–2 กม.
            <br />
            + เดินทางสะดวก
          </strong>
          <p>ย่านธุรกิจ · นิคมอุตสาหกรรม · มหาวิทยาลัย · ศูนย์ราชการ · BTS MRT Airport Rail Link</p>
        </aside>
      </section>

      {candidates.length === 0 ? (
        <section className="card empty-state">
          <span className="empty-icon">
            <Icon name="sparkles" size={26} />
          </span>
          <h2>ยังไม่มีทรัพย์ในรายการ</h2>
          <p>
            เริ่มจากทรัพย์ที่คุณกำลังดูอยู่หนึ่งรายการ แล้วบันทึกว่าแหล่งงานและการเดินทางในละแวกนั้นเป็นอย่างไร
            ตามกฎทองข้อ 1
          </p>
          <ol className="empty-steps">
            <li>
              <span>1</span>เพิ่มทรัพย์และลิงก์ประกาศที่คุณกำลังดู
            </li>
            <li>
              <span>2</span>บันทึกแหล่งงานในระยะ 1–2 กม. และการเดินทาง
            </li>
            <li>
              <span>3</span>เลือกสถานะ: ผ่านกฎข้อ 1 / ยังไม่แน่ใจ / ตัดออก
            </li>
          </ol>
          <a className="btn btn--primary" href="#/new">
            <Icon name="plus" size={16} />
            เพิ่มทรัพย์แรก
          </a>
        </section>
      ) : (
        <section className="list-section" aria-label="รายการทรัพย์ที่กำลังพิจารณา">
          <div className="list-bar">
            <div className="filter-chips" role="group" aria-label="กรองตามสถานะ">
              {FILTERS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`filter-chip ${filter === item.value ? "is-active" : ""}`}
                  aria-pressed={filter === item.value}
                  onClick={() => setFilter(item.value)}
                >
                  {item.label}
                  <span className="filter-count">{counts[item.value]}</span>
                </button>
              ))}
            </div>
            <a className="btn btn--primary btn--sm" href="#/new">
              <Icon name="plus" size={15} />
              เพิ่มทรัพย์
            </a>
          </div>

          <div className="view-switch" role="group" aria-label="มุมมองรายการ">
            <button
              type="button"
              className={`view-btn ${view === "list" ? "is-active" : ""}`}
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
            >
              <Icon name="list" size={15} />
              รายการ
            </button>
            <button
              type="button"
              className={`view-btn ${view === "map" ? "is-active" : ""}`}
              aria-pressed={view === "map"}
              onClick={() => setView("map")}
            >
              <Icon name="pin" size={15} />
              แผนที่
            </button>
          </div>

          <div className={`explorer view-${view}`}>
            <div className="explorer-list">
              {filtered.length === 0 ? (
                <div className="card filter-empty">
                  <p>ไม่มีทรัพย์ในสถานะ “{getFilterLabel(filter)}”</p>
                  <button type="button" className="link-btn" onClick={() => setFilter("all")}>
                    ดูทั้งหมด
                  </button>
                </div>
              ) : (
                <div className="candidate-grid">
                  {filtered.map((candidate) => (
                    <CandidateCard key={candidate.id} candidate={candidate} onDelete={onDelete} />
                  ))}
                </div>
              )}
            </div>
            <aside className="explorer-map">
              <MapView candidates={filtered} />
            </aside>
          </div>
        </section>
      )}
    </div>
  );
}

function getFilterLabel(filter: Filter): string {
  return FILTERS.find((item) => item.value === filter)?.label ?? filter;
}

function CandidateCard({ candidate, onDelete }: { candidate: Candidate; onDelete: (id: string) => void }) {
  const status = getStatusOption(candidate.status);
  const jobLabels = describeSelections(candidate.jobSources, JOB_SOURCE_OPTIONS, candidate.jobOther);
  const transportLabels = describeSelections(candidate.transport, TRANSPORT_OPTIONS, candidate.transportOther);
  const hasRuleData = jobLabels.length > 0 || transportLabels.length > 0 || candidate.distanceKm !== null;

  return (
    <article className={`candidate-card candidate-card--${candidate.status}`}>
      <header className="candidate-head">
        <div className="candidate-title">
          <h2>{candidate.name}</h2>
          <p className="candidate-area">
            <Icon name="pin" size={14} />
            <span>{candidate.area || "ยังไม่ระบุทำเล"}</span>
            <span className={`pin-state ${hasCoordinates(candidate) ? "is-pinned" : ""}`}>
              {hasCoordinates(candidate) ? "ปักหมุดแล้ว" : "ยังไม่ปักหมุด"}
            </span>
          </p>
        </div>
        <span className={`status-badge status-badge--${candidate.status}`}>{status.label}</span>
      </header>

      {(candidate.price !== null || candidate.rent !== null) && (
        <div className="candidate-facts">
          {candidate.price !== null && (
            <span>
              ราคาที่ประกาศ <strong>{formatBaht(candidate.price)}</strong>
            </span>
          )}
          {candidate.rent !== null && (
            <span>
              ค่าเช่าที่ประกาศ <strong>{formatBaht(candidate.rent)}/เดือน</strong>
            </span>
          )}
        </div>
      )}

      {hasRuleData ? (
        <dl className="rule-summary">
          {jobLabels.length > 0 && (
            <div>
              <dt>แหล่งงานในระยะ 1–2 กม.</dt>
              <dd className="chips">
                {jobLabels.map((label) => (
                  <span key={label} className="chip chip--job">
                    {label}
                  </span>
                ))}
              </dd>
            </div>
          )}
          {transportLabels.length > 0 && (
            <div>
              <dt>การเดินทางสะดวก</dt>
              <dd className="chips">
                {transportLabels.map((label) => (
                  <span key={label} className="chip chip--transport">
                    <Icon name="train" size={13} />
                    {label}
                  </span>
                ))}
              </dd>
            </div>
          )}
          {candidate.distanceKm !== null && (
            <div>
              <dt>ระยะทางถึงแหล่งงาน</dt>
              <dd>ประมาณ {formatKm(candidate.distanceKm)}</dd>
            </div>
          )}
        </dl>
      ) : (
        <p className="rule-missing">ยังไม่ได้บันทึกข้อมูลตามกฎข้อ 1</p>
      )}

      {candidate.evidence.trim() && <p className="candidate-evidence">{candidate.evidence}</p>}

      <footer className="candidate-foot">
        {isHttpUrl(candidate.listingUrl) ? (
          <a className="listing-link" href={candidate.listingUrl} target="_blank" rel="noopener noreferrer">
            ดูประกาศ
            <Icon name="external" size={14} />
          </a>
        ) : (
          <span className="muted small">ไม่มีลิงก์ประกาศ</span>
        )}
        <div className="candidate-actions">
          <a className="btn btn--ghost btn--sm" href={`#/edit/${encodeURIComponent(candidate.id)}`}>
            <Icon name="edit" size={14} />
            แก้ไข
          </a>
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--danger-text"
            onClick={() => {
              if (window.confirm(`ลบ “${candidate.name}” ออกจากรายการหรือไม่?`)) onDelete(candidate.id);
            }}
          >
            <Icon name="trash" size={14} />
            ลบ
          </button>
        </div>
      </footer>
    </article>
  );
}
