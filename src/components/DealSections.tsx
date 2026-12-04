import { useMemo, useState } from "react";
import type { Deal, DealResult } from "../lib/types";
import { amortization, computeDeal } from "../lib/finance";
import { formatPct, formatTHB, formatNumber } from "../lib/format";
import { Badge, Card, Segmented } from "./ui";
import { CashflowChart, SensitivityGrid } from "./charts";
import { Icon } from "./Icon";

export type DetailTab = "projection" | "amortization" | "sensitivity" | "stress";

export function ProjectionSection({ result }: { result: DealResult }) {
  return (
    <div className="stack">
      <Card
        title="กระแสเงินสดตลอดอายุถือครอง"
        subtitle={`ประมาณการ ${result.years.length} ปี รวมการขายออกในปีสุดท้าย`}
        icon="trend"
      >
        <CashflowChart years={result.years} />
      </Card>

      <Card title="ตารางประมาณการรายปี" subtitle="ตัวเลขก่อนและหลังภาษี พร้อมเงินกู้คงเหลือและมูลค่าทรัพย์" icon="file">
        <div className="table-wrap">
          <table className="table table--dense">
            <thead>
              <tr>
                <th scope="col">ปี</th>
                <th scope="col" className="num">รายได้</th>
                <th scope="col" className="num">NOI</th>
                <th scope="col" className="num">ค่างวด</th>
                <th scope="col" className="num">ภาษี</th>
                <th scope="col" className="num">หลังภาษี</th>
                <th scope="col" className="num">สะสม</th>
                <th scope="col" className="num">หนี้คงเหลือ</th>
                <th scope="col" className="num">มูลค่าทรัพย์</th>
              </tr>
            </thead>
            <tbody>
              {result.years.map((row) => (
                <tr key={row.year}>
                  <th scope="row">{row.year}</th>
                  <td className="num">{formatTHB(row.egi)}</td>
                  <td className="num">{formatTHB(row.noi)}</td>
                  <td className="num">{formatTHB(row.debtService)}</td>
                  <td className="num">{formatTHB(row.tax)}</td>
                  <td className={`num ${row.afterTaxCF < 0 ? "is-negative" : ""}`}>{formatTHB(row.afterTaxCF)}</td>
                  <td className="num">{formatTHB(row.cumulativeCF)}</td>
                  <td className="num">{formatTHB(row.balance)}</td>
                  <td className="num">{formatTHB(row.propertyValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="ผลลัพธ์เมื่อขายออก" subtitle={`ปีที่ ${result.exit.year}`} icon="wallet">
        <div className="exit-grid">
          <div>
            <span>มูลค่าทรัพย์ตอนขาย</span>
            <strong className="num">{formatTHB(result.exit.value)}</strong>
          </div>
          <div>
            <span>หักค่าใช้จ่ายในการขาย</span>
            <strong className="num is-negative">−{formatTHB(result.exit.sellingCosts)}</strong>
          </div>
          <div>
            <span>หักเงินกู้คงเหลือ</span>
            <strong className="num is-negative">−{formatTHB(result.exit.balance)}</strong>
          </div>
          <div className="is-total">
            <span>เงินสุทธิที่ได้รับ</span>
            <strong className="num">{formatTHB(result.exit.netProceeds)}</strong>
          </div>
          <div>
            <span>IRR</span>
            <strong className="num">{result.metrics.irrPct === null ? "—" : formatPct(result.metrics.irrPct)}</strong>
          </div>
          <div>
            <span>ผลรวมเงินที่ได้ / เงินที่ลง</span>
            <strong className="num">{result.metrics.equityMultiple.toFixed(2)}x</strong>
          </div>
        </div>
      </Card>
    </div>
  );
}

export function AmortizationSection({ deal, result }: { deal: Deal; result: DealResult }) {
  const [showAll, setShowAll] = useState(false);

  const rows = useMemo(() => {
    const schedule = amortization(result.loan, deal.interestRatePct, deal.loanTermYears);
    const yearly = [];
    for (let year = 0; year < Math.ceil(schedule.length / 12); year += 1) {
      const slice = schedule.slice(year * 12, year * 12 + 12);
      if (slice.length === 0) continue;
      yearly.push({
        year: year + 1,
        payment: slice.reduce((sum, row) => sum + row.payment, 0),
        interest: slice.reduce((sum, row) => sum + row.interest, 0),
        principal: slice.reduce((sum, row) => sum + row.principal, 0),
        balance: slice[slice.length - 1].balance,
      });
    }
    return yearly;
  }, [result.loan, deal.interestRatePct, deal.loanTermYears]);

  if (rows.length === 0) {
    return (
      <Card title="ตารางผ่อนชำระ" icon="calculator">
        <p className="muted">ดีลนี้ไม่มีเงินกู้ — ไม่มีตารางผ่อนชำระ</p>
      </Card>
    );
  }

  const visible = showAll ? rows : rows.slice(0, 10);

  return (
    <Card
      title="ตารางผ่อนชำระรายปี"
      subtitle={`เงินกู้ ${formatTHB(result.loan)} · ดอกเบี้ย ${formatPct(deal.interestRatePct)} · ${deal.loanTermYears} ปี`}
      icon="calculator"
      actions={
        rows.length > 10 ? (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setShowAll((current) => !current)}>
            {showAll ? "ย่อตาราง" : `ดูทั้งหมด ${rows.length} ปี`}
          </button>
        ) : undefined
      }
    >
      <div className="table-wrap">
        <table className="table table--dense">
          <thead>
            <tr>
              <th scope="col">ปี</th>
              <th scope="col" className="num">ค่างวดรวม</th>
              <th scope="col" className="num">ดอกเบี้ย</th>
              <th scope="col" className="num">เงินต้น</th>
              <th scope="col" className="num">เงินกู้คงเหลือ</th>
              <th scope="col">สัดส่วนเงินต้น</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => {
              const principalShare = row.payment > 0 ? (row.principal / row.payment) * 100 : 0;
              return (
                <tr key={row.year}>
                  <th scope="row">{row.year}</th>
                  <td className="num">{formatTHB(row.payment)}</td>
                  <td className="num">{formatTHB(row.interest)}</td>
                  <td className="num">{formatTHB(row.principal)}</td>
                  <td className="num">{formatTHB(row.balance)}</td>
                  <td>
                    <div className="inline-bar" aria-hidden="true">
                      <span style={{ width: `${principalShare}%` }} />
                    </div>
                    <span className="inline-bar-label num">{formatNumber(principalShare, 0)}%</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="table-note">
        <Icon name="info" size={14} /> ดอกเบี้ยปีแรกส่วนใหญ่จะสูงกว่าเงินต้น — ยิ่งผ่อนนาน สัดส่วนเงินต้นยิ่งเพิ่มขึ้น
      </p>
    </Card>
  );
}

const RENT_STEPS = [-20, -10, -5, 0, 5, 10, 20];

export function SensitivitySection({ deal }: { deal: Deal }) {
  const [metric, setMetric] = useState<"cf" | "coc">("cf");
  const rateBase = deal.interestRatePct;
  const rateSteps = useMemo(() => {
    const raw = [-2, -1, 0, 1, 2, 3].map((delta) => Math.max(0, Math.round((rateBase + delta) * 10) / 10));
    return Array.from(new Set(raw));
  }, [rateBase]);

  const values = useMemo(
    () =>
      RENT_STEPS.map((rentDelta) =>
        rateSteps.map((rate) => {
          const scenario = computeDeal({
            ...deal,
            rentMonthly: Math.max(0, deal.rentMonthly * (1 + rentDelta / 100)),
            interestRatePct: rate,
          });
          return metric === "cf" ? scenario.metrics.monthlyAfterTaxCF : scenario.metrics.cashOnCashPct;
        }),
      ),
    [deal, rateSteps, metric],
  );

  return (
    <Card
      title="ความอ่อนไหวของผลลัพธ์"
      subtitle="ถ้าค่าเช่าหรือดอกเบี้ยเปลี่ยน กระแสเงินสดของคุณจะเป็นอย่างไร"
      icon="percent"
      actions={
        <Segmented
          value={metric}
          onChange={setMetric}
          options={[
            { value: "cf", label: "กระแสเงินสด/เดือน" },
            { value: "coc", label: "Cash-on-Cash" },
          ]}
        />
      }
    >
      <SensitivityGrid
        rentSteps={RENT_STEPS}
        rateSteps={rateSteps}
        values={values}
        unit={metric === "cf" ? "thb" : "pct"}
      />
      <p className="table-note">
        <Icon name="info" size={14} /> แถวคือการเปลี่ยนแปลงของค่าเช่า คอลัมน์คืออัตราดอกเบี้ยที่อาจเกิดขึ้น (รวมส่วนต่างจากอัตราปัจจุบัน)
        ช่องสีเขียวคือกระแสเงินสดเป็นบวก
      </p>
    </Card>
  );
}

export function StressSection({ result }: { result: DealResult }) {
  return (
    <div className="stack">
      <Card title="ทดสอบความเสี่ยง" subtitle="สี่สถานการณ์ที่เกิดขึ้นได้จริง และผลกระทบต่อกระแสเงินสด" icon="shield">
        <div className="stress-grid">
          {result.stress.map((item) => {
            const tone = item.status === "ok" ? "pass" : item.status === "tight" ? "warn" : "fail";
            const label = item.status === "ok" ? "รับได้" : item.status === "tight" ? "ตึงตัว" : "รับไม่ได้";
            return (
              <div key={item.id} className={`stress-card is-${item.status}`}>
                <div className="stress-top">
                  <span className="stress-label">{item.label}</span>
                  <Badge tone={tone}>{label}</Badge>
                </div>
                <strong className={`num ${item.monthlyCF < 0 ? "is-negative" : ""}`}>{formatTHB(item.monthlyCF, { sign: true })}</strong>
                <span className="stress-sub">ต่อเดือน · DSCR {item.dscr === null ? "ไม่มีหนี้" : `${item.dscr.toFixed(2)}x`}</span>
                <p>{item.detail}</p>
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="อ่านผลลัพธ์อย่างไร" icon="book">
        <ul className="plain-list">
          <li>
            <strong>กระแสเงินสดติดลบ</strong> ไม่ได้แปลว่าดีลแย่เสมอไป หากทำเลโตและคุณมีเงินสำรองรับได้ — แต่ต้องรู้ตัวและมีแผนชัดเจน
          </li>
          <li>
            <strong>DSCR ต่ำกว่า 1.1</strong> คือสัญญาณอันตราย เพราะรายได้ค่าเช่าแทบไม่พอผ่อน และคุณต้องใช้เงินเดือนอุดตลอดเวลา
          </li>
          <li>
            <strong>ดอกเบี้ย +2%</strong> มักเกิดขึ้นจริงเมื่อสิ้นสุดโปรโมชันปีแรกหรือเมื่อรีไฟแนนซ์ ควรทดสอบก่อนซื้อเสมอ
          </li>
          <li>
            <strong>ห้องว่าง 6 เดือน</strong> อาจเกิดจากเปลี่ยนผู้เช่า ซ่อมแซม หรือตลาดอ่อนตัว — เงินสำรอง 6 เดือนคือเกราะของคุณ
          </li>
        </ul>
      </Card>
    </div>
  );
}

export function AssumptionsCard({ deal, result }: { deal: Deal; result: DealResult }) {
  const items = [
    { label: "ค่าเช่าเริ่มต้น", value: `${formatTHB(deal.rentMonthly)} / เดือน` },
    { label: "อัตราห้องว่าง", value: formatPct(deal.vacancyPct, 0) },
    { label: "ดอกเบี้ยเงินกู้", value: formatPct(deal.interestRatePct) },
    { label: "ระยะเวลากู้", value: `${deal.loanTermYears} ปี` },
    { label: "การเติบโตค่าเช่า", value: `${formatPct(deal.rentGrowthPct)} / ปี` },
    { label: "การเติบโตค่าใช้จ่าย", value: `${formatPct(deal.opexGrowthPct)} / ปี` },
    { label: "ราคาทรัพย์เติบโต", value: `${formatPct(deal.appreciationPct)} / ปี` },
    { label: "ค่าใช้จ่ายตอนขาย", value: formatPct(deal.sellingCostPct) },
    { label: "วิธีหักค่าใช้จ่ายภาษี", value: deal.taxMethod === "standard" ? "เหมาจ่าย 30%" : "หักตามจริง" },
    { label: "ระยะเวลาถือครอง", value: `${deal.holdYears} ปี` },
  ];

  return (
    <Card
      title="สมมติฐานที่ใช้"
      subtitle={`เงินสดเริ่มต้น ${formatTHB(result.totalCash)} · ผลตอบแทนเงินสด ${formatPct(result.metrics.cashOnCashPct)}`}
      icon="info"
    >
      <dl className="assumption-grid">
        {items.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd className="num">{item.value}</dd>
          </div>
        ))}
      </dl>
      <div className="callout callout--info">
        <Icon name="info" size={18} />
        <div>
          <strong>ข้อจำกัดของแบบจำลอง</strong>
          <div className="callout-body">
            ตัวเลขทั้งหมดเป็นการประมาณการจากสมมติฐานของคุณ ไม่ใช่ราคาประเมินหรือคำแนะนำการลงทุน ภาษีคำนวณจากอัตราขั้นบันไดของบุคคลธรรมดา
            และยังไม่รวมค่าเสื่อมราคา ค่าใช้จ่ายในการโอนที่อาจเจรจาได้ หรือภาษีนิติบุคคล ผลลัพธ์จริงอาจแตกต่างอย่างมีนัยสำคัญ
          </div>
        </div>
      </div>
    </Card>
  );
}
