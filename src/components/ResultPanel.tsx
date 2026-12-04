import type { DealResult } from "../lib/types";
import { formatPct, formatTHB, compactTHB, formatMultiple } from "../lib/format";
import { Badge, ScoreRing } from "./ui";
import { CostBar } from "./charts";
import { Icon } from "./Icon";

const TIPS: Record<string, string> = {
  cashflow: "ลองต่อรองราคาลง 3–5% เพิ่มเงินดาวน์ หรือปล่อยเช่าให้สูงขึ้นเล็กน้อย",
  dscr: "ขอยืดระยะเวลากู้ หรือลดวงเงินกู้เพื่อให้ค่างวดเบาลง",
  coc: "ลดต้นทุนตกแต่ง/เฟอร์นิเจอร์ หรือหาทางเพิ่มค่าเช่าโดยไม่ต้องลงทุนหนัก",
  irr: "ทบทวนสมมติฐานราคาขายและค่าเช่า หรือเลือกทำเลที่โตกว่านี้",
  breakeven: "หยุดพักดีลนี้ หรือเจรจาราคาให้ต่ำลงเพื่อเพิ่ม cushion",
};

export function ResultPanel({
  result,
  onSave,
  saved,
  isNew,
}: {
  result: DealResult;
  onSave: () => void;
  saved: boolean;
  isNew: boolean;
}) {
  const { metrics, verdict } = result;
  const tone = verdict.grade === "strong" ? "pass" : verdict.grade === "fair" ? "warn" : "fail";
  const tips = verdict.checks.filter((check) => check.status !== "pass").slice(0, 2);

  return (
    <div className="result-stack">
      <section className={`verdict verdict--${verdict.grade}`}>
        <div className="verdict-top">
          <ScoreRing score={verdict.score} grade={verdict.grade} size={92} />
          <div className="verdict-copy">
            <span className="verdict-eyebrow">คะแนนความพร้อมของดีล</span>
            <h2>{verdict.headline}</h2>
            <Badge tone={tone}>{verdict.grade === "strong" ? "ผ่านเกณฑ์" : verdict.grade === "fair" ? "ต้องเจรจา" : "เสี่ยงสูง"}</Badge>
          </div>
        </div>

        <ul className="check-list">
          {verdict.checks.map((check) => (
            <li key={check.id} className={`check-item check-item--${check.status}`}>
              <span className="check-icon">
                <Icon name={check.status === "pass" ? "check" : check.status === "warn" ? "alert" : "close"} size={13} />
              </span>
              <span className="check-label">{check.label}</span>
              <span className="check-value num">{check.value}</span>
              <span className="check-target num">{check.target}</span>
            </li>
          ))}
        </ul>

        {tips.length > 0 && (
          <div className="verdict-tips">
            <span className="verdict-tips-title">
              <Icon name="sparkles" size={14} /> จุดที่ควรเจรจา
            </span>
            <ul>
              {tips.map((check) => (
                <li key={check.id}>{TIPS[check.id]}</li>
              ))}
            </ul>
          </div>
        )}

        <button type="button" className="btn btn--gold btn--block" onClick={onSave}>
          <Icon name={saved ? "check" : "download"} size={16} />
          {saved ? "บันทึกแล้ว" : isNew ? "บันทึกดีลนี้เข้าพอร์ต" : "บันทึกการแก้ไข"}
        </button>
      </section>

      <section className="card kpi-card">
        <div className="kpi-grid">
          <div className={`kpi ${metrics.monthlyAfterTaxCF >= 0 ? "is-positive" : "is-negative"}`}>
            <span>กระแสเงินสด/เดือน</span>
            <strong className="num">{formatTHB(metrics.monthlyAfterTaxCF)}</strong>
            <small>หลังหักค่างวดและภาษี</small>
          </div>
          <div className="kpi">
            <span>Cash-on-Cash</span>
            <strong className="num">{formatPct(metrics.cashOnCashPct)}</strong>
            <small>ผลตอบแทนเงินสดที่ลง</small>
          </div>
          <div className={`kpi ${metrics.dscr !== null && metrics.dscr < 1.25 ? "is-warn" : ""}`}>
            <span>DSCR</span>
            <strong className="num">{metrics.dscr === null ? "ไม่มีหนี้" : `${metrics.dscr.toFixed(2)}x`}</strong>
            <small>เป้าหมาย ≥ 1.25x</small>
          </div>
          <div className="kpi">
            <span>IRR</span>
            <strong className="num">{metrics.irrPct === null ? "—" : formatPct(metrics.irrPct)}</strong>
            <small>รวมกำไรจากการขาย</small>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="panel-head">
          <h3>เงินสดที่ต้องใช้</h3>
          <span className="panel-total num">{formatTHB(result.totalCash)}</span>
        </div>
        <CostBar
          items={[
            { label: "เงินดาวน์", amount: result.downPayment, color: "#0e7a55" },
            {
              label: "ค่าโอนและค่าธรรมเนียม",
              amount: result.closingCosts - result.closingCostItems.filter((i) => ["renovation", "furnishing"].includes(i.key)).reduce((s, i) => s + i.amount, 0),
              color: "#c79a2e",
            },
            {
              label: "ตกแต่ง & เฟอร์นิเจอร์",
              amount: result.closingCostItems.filter((i) => ["renovation", "furnishing"].includes(i.key)).reduce((s, i) => s + i.amount, 0),
              color: "#3f7d8c",
            },
          ].filter((item) => item.amount > 0)}
        />
        <dl className="detail-list">
          <div>
            <dt>เงินดาวน์</dt>
            <dd className="num">{formatTHB(result.downPayment)}</dd>
          </div>
          <div>
            <dt>ค่าใช้จ่ายในการซื้อ</dt>
            <dd className="num">{formatTHB(result.closingCosts)}</dd>
          </div>
          <div>
            <dt>เงินกู้</dt>
            <dd className="num">{formatTHB(result.loan)}</dd>
          </div>
        </dl>
      </section>

      <section className="card">
        <div className="panel-head">
          <h3>กระแสเงินสดรายเดือน</h3>
          <span className="panel-sub">เฉลี่ยปีแรก</span>
        </div>
        <dl className="cash-list">
          <div>
            <dt>ค่าเช่า</dt>
            <dd className="num">{formatTHB(result.monthly.grossRent)}</dd>
          </div>
          {result.monthly.otherIncome > 0 && (
            <div>
              <dt>รายได้อื่น</dt>
              <dd className="num">{formatTHB(result.monthly.otherIncome)}</dd>
            </div>
          )}
          <div className="is-muted">
            <dt>หักห้องว่าง</dt>
            <dd className="num">−{formatTHB(result.monthly.vacancyLoss)}</dd>
          </div>
          <div>
            <dt>รายได้สุทธิ (EGI)</dt>
            <dd className="num">{formatTHB(result.monthly.egi)}</dd>
          </div>
          <div className="is-muted">
            <dt>ค่าใช้จ่ายดำเนินงาน</dt>
            <dd className="num">−{formatTHB(result.monthly.opex)}</dd>
          </div>
          <div className="is-subtotal">
            <dt>NOI</dt>
            <dd className="num">{formatTHB(result.monthly.noi)}</dd>
          </div>
          <div className="is-muted">
            <dt>ค่างวด</dt>
            <dd className="num">−{formatTHB(result.monthly.debtService)}</dd>
          </div>
          <div className="is-muted">
            <dt>ภาษีเงินได้ (ประมาณ)</dt>
            <dd className="num">{result.monthly.tax > 0 ? `−${formatTHB(result.monthly.tax)}` : formatTHB(0)}</dd>
          </div>
          <div className={`is-total ${result.monthly.afterTaxCF >= 0 ? "is-positive" : "is-negative"}`}>
            <dt>เหลือต่อเดือน</dt>
            <dd className="num">{formatTHB(result.monthly.afterTaxCF, { sign: true })}</dd>
          </div>
        </dl>
      </section>

      <section className="card mini-metrics">
        <div>
          <span>Gross yield</span>
          <strong className="num">{formatPct(metrics.grossYieldPct)}</strong>
        </div>
        <div>
          <span>Net yield</span>
          <strong className="num">{formatPct(metrics.netYieldPct)}</strong>
        </div>
        <div>
          <span>Cap rate</span>
          <strong className="num">{formatPct(metrics.capRatePct)}</strong>
        </div>
        <div>
          <span>Equity multiple</span>
          <strong className="num">{formatMultiple(metrics.equityMultiple)}</strong>
        </div>
        <div>
          <span>Break-even occupancy</span>
          <strong className="num">{formatPct(metrics.breakEvenOccupancyPct, 0)}</strong>
        </div>
        <div>
          <span>เงินต้นที่ผ่อนแล้ว</span>
          <strong className="num">{compactTHB(result.loan - (result.years.at(-1)?.balance ?? 0))}</strong>
        </div>
      </section>
    </div>
  );
}
