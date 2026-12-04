import { useMemo } from "react";
import type { Deal } from "../lib/types";
import { computeDeal } from "../lib/finance";
import { formatPct, formatTHB, compactTHB, formatDate } from "../lib/format";
import { navigate } from "../lib/router";
import { useApp } from "../state/AppContext";
import { Badge, Callout, Card, EmptyState, ProgressBar } from "../components/ui";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { PLAN_PHASES } from "../lib/content";

const TYPE_LABEL: Record<Deal["propertyType"], string> = {
  condo: "คอนโด",
  house: "บ้านเดี่ยว",
  townhouse: "ทาวน์เฮาส์",
  other: "อื่น ๆ",
};

const PLAN_TOTAL = PLAN_PHASES.reduce((sum, phase) => sum + phase.tasks.length, 0);

export function DashboardPage() {
  const { state, dispatch, duplicateDeal } = useApp();
  const notify = useToast();

  const rows = useMemo(
    () =>
      state.deals.map((deal) => ({
        deal,
        result: computeDeal(deal),
      })),
    [state.deals],
  );

  const summary = useMemo(() => {
    const totalCash = rows.reduce((sum, row) => sum + row.result.totalCash, 0);
    const totalCF = rows.reduce((sum, row) => sum + row.result.metrics.monthlyAfterTaxCF, 0);
    const totalRent = rows.reduce((sum, row) => sum + row.result.monthly.grossRent, 0);
    const totalNoi = rows.reduce((sum, row) => sum + row.result.monthly.noi, 0);
    const totalDebt = rows.reduce((sum, row) => sum + row.result.monthly.debtService, 0);
    const passing = rows.filter((row) => row.result.verdict.grade === "strong").length;
    return {
      totalCash,
      totalCF,
      totalRent,
      totalNoi,
      totalDebt,
      coc: totalCash > 0 ? (totalCF * 12 * 100) / totalCash : 0,
      dscr: totalDebt > 0 ? totalNoi / totalDebt : null,
      passing,
    };
  }, [rows]);

  const samples = state.deals.filter((deal) => deal.isSample);
  const maxAbsCF = Math.max(1, ...rows.map((row) => Math.abs(row.result.metrics.monthlyAfterTaxCF)));

  const handleDelete = (deal: Deal) => {
    if (!window.confirm(`ลบดีล “${deal.name}” หรือไม่?`)) return;
    dispatch({ type: "delete", id: deal.id });
    notify("ลบดีลแล้ว");
  };

  const removeSamples = () => {
    if (!window.confirm("ลบดีลตัวอย่างทั้งหมดหรือไม่?")) return;
    samples.forEach((deal) => dispatch({ type: "delete", id: deal.id }));
    notify("ลบดีลตัวอย่างแล้ว");
  };

  return (
    <div className="stack">
      <section className="hero">
        <div className="hero-text">
          <span className="hero-eyebrow">START WITH THE NUMBERS</span>
          <h2>อ่านหนังสือเล่มเดียวไม่ทำให้รวย — แต่การวิเคราะห์ทุกดีลอย่างมีวินัยพาคุณเข้าใกล้ได้</h2>
          <p>ใส่ราคา ค่าเช่า และค่าใช้จ่ายจริงของทรัพย์ที่คุณกำลังสนใจ แล้วให้ตัวเลขบอกว่าดีลนั้นเลี้ยงตัวเองได้หรือไม่</p>
          <div className="hero-actions">
            <button type="button" className="btn btn--primary" onClick={() => navigate("/deal/new")}>
              <Icon name="plus" size={16} />
              เริ่มวิเคราะห์ดีลแรก
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => navigate("/plan")}>
              ดูแผน 90 วัน
              <Icon name="arrow-right" size={16} />
            </button>
          </div>
        </div>
        <div className="hero-panel">
          <div>
            <span>เงินลงทุนรวม</span>
            <strong className="num">{compactTHB(summary.totalCash)}</strong>
          </div>
          <div>
            <span>ค่าเช่าที่คาดหวัง/เดือน</span>
            <strong className="num">{compactTHB(summary.totalRent)}</strong>
          </div>
          <div>
            <span>กระแสเงินสด/เดือน</span>
            <strong className={`num ${summary.totalCF < 0 ? "is-negative" : ""}`}>{formatTHB(summary.totalCF, { sign: true })}</strong>
          </div>
        </div>
      </section>

      {state.deals.length === 0 ? (
        <Card>
          <EmptyState
            icon="calculator"
            title="ยังไม่มีดีลในพอร์ต"
            body="เริ่มจากดีลตัวอย่างเพื่อดูว่าตัวเลขทั้งหมดทำงานอย่างไร หรือสร้างดีลจริงของคุณเองเลย"
            action={
              <div className="empty-actions">
                <button type="button" className="btn btn--primary" onClick={() => navigate("/deal/new")}>
                  สร้างดีลใหม่
                </button>
                <button type="button" className="btn btn--ghost" onClick={() => dispatch({ type: "seed" })}>
                  โหลดดีลตัวอย่าง
                </button>
              </div>
            }
          />
        </Card>
      ) : (
        <>
          <div className="stat-grid">
            <div className="card stat-card">
              <span className="stat-label">ดีลในพอร์ต</span>
              <strong className="stat-value num">{state.deals.length}</strong>
              <span className="stat-sub">
                ผ่านเกณฑ์ {summary.passing} ดีล · ต้องเจรจา {rows.filter((r) => r.result.verdict.grade === "fair").length} ดีล · เสี่ยง{" "}
                {rows.filter((r) => r.result.verdict.grade === "weak").length} ดีล
              </span>
            </div>
            <div className="card stat-card">
              <span className="stat-label">เงินสดที่ลงไปแล้ว</span>
              <strong className="stat-value num">{compactTHB(summary.totalCash)}</strong>
              <span className="stat-sub">เงินดาวน์ + ค่าโอน + ตกแต่ง</span>
            </div>
            <div className={`card stat-card ${summary.totalCF < 0 ? "is-negative" : "is-positive"}`}>
              <span className="stat-label">กระแสเงินสดสุทธิ/เดือน</span>
              <strong className="stat-value num">{formatTHB(summary.totalCF, { sign: true })}</strong>
              <span className="stat-sub">{summary.totalCF >= 0 ? "พอร์ตเลี้ยงตัวเองได้" : "ต้องเติมเงินจากรายได้อื่น"}</span>
            </div>
            <div className="card stat-card">
              <span className="stat-label">DSCR รวม</span>
              <strong className="stat-value num">{summary.dscr === null ? "—" : `${summary.dscr.toFixed(2)}x`}</strong>
              <span className="stat-sub">เป้าหมาย ≥ 1.25x · CoC {formatPct(summary.coc)}</span>
            </div>
          </div>

          {samples.length > 0 && (
            <Callout tone="warn" title="คุณกำลังดูดีลตัวอย่าง" icon="info">
              ตัวเลขทั้งสองรายการเป็นตัวอย่างเพื่อสาธิตการทำงาน ไม่ใช่ข้อมูลตลาดจริง —{" "}
              <button type="button" className="link-btn" onClick={removeSamples}>
                ลบดีลตัวอย่างทั้งหมด
              </button>
            </Callout>
          )}

          <div className="dashboard-grid">
            <Card
              title="ดีลของคุณ"
              subtitle="เรียงตามคะแนนความพร้อมและกระแสเงินสด"
              icon="building"
              actions={
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => navigate("/compare")}>
                  เปรียบเทียบทั้งหมด
                  <Icon name="arrow-right" size={15} />
                </button>
              }
            >
              <div className="deal-list">
                {rows
                  .slice()
                  .sort((a, b) => b.result.verdict.score - a.result.verdict.score)
                  .map(({ deal, result }) => (
                    <article key={deal.id} className="deal-card">
                      <button type="button" className="deal-card-main" onClick={() => navigate(`/deal/${deal.id}`)}>
                        <div className="deal-card-head">
                          <div>
                            <h3>{deal.name}</h3>
                            <p>
                              {TYPE_LABEL[deal.propertyType]} · {deal.district || "ยังไม่ระบุทำเล"} · {deal.sizeSqm} ตร.ม.
                            </p>
                          </div>
                          <Badge
                            tone={result.verdict.grade === "strong" ? "pass" : result.verdict.grade === "fair" ? "warn" : "fail"}
                          >
                            {result.verdict.score} คะแนน
                          </Badge>
                        </div>

                        <div className="deal-card-metrics">
                          <div>
                            <span>ราคา</span>
                            <strong className="num">{compactTHB(deal.price)}</strong>
                          </div>
                          <div>
                            <span>ค่าเช่า/เดือน</span>
                            <strong className="num">{formatTHB(deal.rentMonthly)}</strong>
                          </div>
                          <div>
                            <span>เหลือ/เดือน</span>
                            <strong className={`num ${result.metrics.monthlyAfterTaxCF < 0 ? "is-negative" : ""}`}>
                              {formatTHB(result.metrics.monthlyAfterTaxCF, { sign: true })}
                            </strong>
                          </div>
                          <div>
                            <span>CoC</span>
                            <strong className="num">{formatPct(result.metrics.cashOnCashPct)}</strong>
                          </div>
                          <div>
                            <span>DSCR</span>
                            <strong className="num">{result.metrics.dscr === null ? "—" : `${result.metrics.dscr.toFixed(2)}x`}</strong>
                          </div>
                          <div>
                            <span>IRR</span>
                            <strong className="num">{result.metrics.irrPct === null ? "—" : formatPct(result.metrics.irrPct)}</strong>
                          </div>
                        </div>

                        <div className="deal-card-bar">
                          <span
                            className={result.metrics.monthlyAfterTaxCF >= 0 ? "is-pos" : "is-neg"}
                            style={{ width: `${(Math.abs(result.metrics.monthlyAfterTaxCF) / maxAbsCF) * 100}%` }}
                          />
                        </div>
                      </button>

                      <div className="deal-card-foot">
                        <span>แก้ไข {formatDate(deal.updatedAt)}</span>
                        <div>
                          <button type="button" className="link-btn" onClick={() => duplicateDeal(deal.id)}>
                            ทำสำเนา
                          </button>
                          <button type="button" className="link-btn is-danger" onClick={() => handleDelete(deal)}>
                            ลบ
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
              </div>
            </Card>

            <div className="stack">
              <Card title="วินัยก่อนซื้อ" subtitle="สี่ข้อที่ควรผ่านก่อนโอนเงิน" icon="shield">
                <ul className="rule-list">
                  <li>
                    <span className="rule-num">01</span>
                    <div>
                      <strong>DSCR ≥ 1.25</strong>
                      <p>รายได้ค่าเช่าต้องมากกว่าค่างวดอย่างน้อย 25%</p>
                    </div>
                  </li>
                  <li>
                    <span className="rule-num">02</span>
                    <div>
                      <strong>เงินสำรอง 6 เดือน</strong>
                      <p>แยกจากเงินดาวน์ และไม่แตะเกินจำเป็น</p>
                    </div>
                  </li>
                  <li>
                    <span className="rule-num">03</span>
                    <div>
                      <strong>ผ่านเกณฑ์อย่างน้อย 4 ใน 5 ข้อ</strong>
                      <p>ถ้าติดลบกระแสเงินสด ต้องมีเหตุผลที่ชัดเจน</p>
                    </div>
                  </li>
                  <li>
                    <span className="rule-num">04</span>
                    <div>
                      <strong>วิเคราะห์ 20 ดีลก่อนซื้อ 1 ดีล</strong>
                      <p>ความเร็วในการคัดกรอง คือข้อได้เปรียบของคุณ</p>
                    </div>
                  </li>
                </ul>
              </Card>

              <Card title="ความคืบหน้าแผน 90 วัน" icon="checklist">
                {(() => {
                  const total = PLAN_TOTAL;
                  const done = Object.values(state.plan).filter(Boolean).length;
                  return (
                    <>
                      <div className="progress-head">
                        <span>
                          ทำแล้ว {done} จาก {total} ข้อ
                        </span>
                        <strong className="num">{Math.round((done / total) * 100)}%</strong>
                      </div>
                      <ProgressBar value={(done / total) * 100} />
                      <button type="button" className="btn btn--ghost btn--block" onClick={() => navigate("/plan")}>
                        ไปที่แผนและเช็กลิสต์
                        <Icon name="arrow-right" size={15} />
                      </button>
                    </>
                  );
                })()}
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
