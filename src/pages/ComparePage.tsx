import { Fragment, useMemo, useState } from "react";
import type { Deal } from "../lib/types";
import { computeDeal } from "../lib/finance";
import { formatPct, formatTHB } from "../lib/format";
import { navigate } from "../lib/router";
import { useApp } from "../state/AppContext";
import { Badge, Card, EmptyState } from "../components/ui";
import { Icon } from "../components/Icon";

interface Row {
  key: string;
  label: string;
  section: string;
  direction?: "higher" | "lower";
  format: (deal: Deal, result: ReturnType<typeof computeDeal>) => string;
  value: (deal: Deal, result: ReturnType<typeof computeDeal>) => number | null;
}

const ROWS: Row[] = [
  {
    key: "price",
    label: "ราคาทรัพย์",
    section: "เงินลงทุน",
    format: (deal) => formatTHB(deal.price),
    value: (deal) => deal.price,
  },
  {
    key: "cash",
    label: "เงินสดที่ต้องใช้",
    section: "เงินลงทุน",
    format: (_deal, result) => formatTHB(result.totalCash),
    value: (_deal, result) => result.totalCash,
  },
  {
    key: "loan",
    label: "เงินกู้",
    section: "เงินลงทุน",
    format: (_deal, result) => formatTHB(result.loan),
    value: (_deal, result) => result.loan,
  },
  {
    key: "debt",
    label: "ค่างวด/เดือน",
    section: "เงินลงทุน",
    direction: "lower",
    format: (_deal, result) => formatTHB(result.monthly.debtService),
    value: (_deal, result) => result.monthly.debtService,
  },
  {
    key: "rent",
    label: "ค่าเช่า/เดือน",
    section: "รายได้",
    direction: "higher",
    format: (deal) => formatTHB(deal.rentMonthly),
    value: (deal) => deal.rentMonthly,
  },
  {
    key: "noi",
    label: "NOI/เดือน",
    section: "รายได้",
    direction: "higher",
    format: (_deal, result) => formatTHB(result.monthly.noi),
    value: (_deal, result) => result.monthly.noi,
  },
  {
    key: "cf",
    label: "กระแสเงินสด/เดือน",
    section: "รายได้",
    direction: "higher",
    format: (_deal, result) => formatTHB(result.metrics.monthlyAfterTaxCF, { sign: true }),
    value: (_deal, result) => result.metrics.monthlyAfterTaxCF,
  },
  {
    key: "gross",
    label: "Gross yield",
    section: "ผลตอบแทน",
    direction: "higher",
    format: (_deal, result) => formatPct(result.metrics.grossYieldPct),
    value: (_deal, result) => result.metrics.grossYieldPct,
  },
  {
    key: "net",
    label: "Net yield",
    section: "ผลตอบแทน",
    direction: "higher",
    format: (_deal, result) => formatPct(result.metrics.netYieldPct),
    value: (_deal, result) => result.metrics.netYieldPct,
  },
  {
    key: "coc",
    label: "Cash-on-Cash",
    section: "ผลตอบแทน",
    direction: "higher",
    format: (_deal, result) => formatPct(result.metrics.cashOnCashPct),
    value: (_deal, result) => result.metrics.cashOnCashPct,
  },
  {
    key: "dscr",
    label: "DSCR",
    section: "ความเสี่ยง",
    direction: "higher",
    format: (_deal, result) => (result.metrics.dscr === null ? "ไม่มีหนี้" : `${result.metrics.dscr.toFixed(2)}x`),
    value: (_deal, result) => result.metrics.dscr,
  },
  {
    key: "breakeven",
    label: "Break-even occupancy",
    section: "ความเสี่ยง",
    direction: "lower",
    format: (_deal, result) => formatPct(result.metrics.breakEvenOccupancyPct, 0),
    value: (_deal, result) => result.metrics.breakEvenOccupancyPct,
  },
  {
    key: "irr",
    label: "IRR",
    section: "ผลตอบแทน",
    direction: "higher",
    format: (_deal, result) => (result.metrics.irrPct === null ? "—" : formatPct(result.metrics.irrPct)),
    value: (_deal, result) => result.metrics.irrPct,
  },
  {
    key: "multiple",
    label: "Equity multiple",
    section: "ผลตอบแทน",
    direction: "higher",
    format: (_deal, result) => `${result.metrics.equityMultiple.toFixed(2)}x`,
    value: (_deal, result) => result.metrics.equityMultiple,
  },
  {
    key: "exit",
    label: "เงินสุทธิเมื่อขาย",
    section: "ระยะยาว",
    format: (_deal, result) => formatTHB(result.exit.netProceeds),
    value: (_deal, result) => result.exit.netProceeds,
  },
  {
    key: "score",
    label: "คะแนนรวม",
    section: "สรุป",
    direction: "higher",
    format: (_deal, result) => `${result.verdict.score} / 100`,
    value: (_deal, result) => result.verdict.score,
  },
];

export function ComparePage() {
  const { state } = useApp();
  const [selected, setSelected] = useState<string[]>(() => state.deals.slice(0, 3).map((deal) => deal.id));

  const deals = useMemo(() => state.deals.filter((deal) => selected.includes(deal.id)).slice(0, 4), [state.deals, selected]);
  const results = useMemo(() => deals.map((deal) => ({ deal, result: computeDeal(deal) })), [deals]);
  const available = state.deals.filter((deal) => !selected.includes(deal.id));
  const sections = Array.from(new Set(ROWS.map((row) => row.section)));

  if (state.deals.length < 2) {
    return (
      <Card>
        <EmptyState
          icon="columns"
          title="ต้องมีอย่างน้อย 2 ดีลจึงจะเปรียบเทียบได้"
          body="สร้างดีลเพิ่ม หรือโหลดดีลตัวอย่างเพื่อลองใช้ตารางเปรียบเทียบ"
          action={
            <div className="empty-actions">
              <button type="button" className="btn btn--primary" onClick={() => navigate("/deal/new")}>
                สร้างดีลใหม่
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => navigate("/dashboard")}>
                กลับหน้าภาพรวม
              </button>
            </div>
          }
        />
      </Card>
    );
  }

  return (
    <div className="stack">
      <Card
        title="เลือกดีลที่ต้องการเทียบ"
        subtitle="สูงสุด 4 ดีล — ตัวเลขที่ดีที่สุดในแต่ละแถวจะถูกไฮไลต์"
        icon="columns"
      >
        <div className="chip-row">
          {state.deals.map((deal) => {
            const active = selected.includes(deal.id);
            return (
              <button
                key={deal.id}
                type="button"
                className={`deal-chip ${active ? "is-active" : ""}`}
                onClick={() =>
                  setSelected((current) =>
                    active ? current.filter((id) => id !== deal.id) : current.length >= 4 ? current : [...current, deal.id],
                  )
                }
              >
                <span className="deal-chip-dot" />
                {deal.name}
                {active && <Icon name="check" size={14} />}
              </button>
            );
          })}
          {available.length > 0 && <span className="chip-hint">เลือกได้อีก {Math.max(0, 4 - selected.length)} ดีล</span>}
        </div>
      </Card>

      {deals.length < 2 ? (
        <Card>
          <EmptyState icon="columns" title="เลือกอย่างน้อย 2 ดีล" body="กดชื่อดีลด้านบนเพื่อเพิ่มเข้าตารางเปรียบเทียบ" />
        </Card>
      ) : (
        <Card className="compare-card">
          <div className="table-wrap table-wrap--compare">
            <table className="table compare-table">
              <thead>
                <tr>
                  <th scope="col" className="compare-sticky">
                    เกณฑ์
                  </th>
                  {results.map(({ deal, result }) => (
                    <th key={deal.id} scope="col">
                      <div className="compare-head">
                        <button type="button" className="compare-name" onClick={() => navigate(`/deal/${deal.id}`)}>
                          {deal.name}
                        </button>
                        <span className="compare-sub">{deal.district || "ไม่ระบุทำเล"}</span>
                        <Badge
                          tone={result.verdict.grade === "strong" ? "pass" : result.verdict.grade === "fair" ? "warn" : "fail"}
                        >
                          {result.verdict.grade === "strong" ? "ผ่าน" : result.verdict.grade === "fair" ? "ต้องเจรจา" : "เสี่ยง"}
                        </Badge>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sections.map((section) => (
                  <Fragment key={`section-${section}`}>
                    <tr className="compare-section">
                      <th colSpan={results.length + 1} scope="colgroup">
                        {section}
                      </th>
                    </tr>
                    {ROWS.filter((row) => row.section === section).map((row) => {
                      const values = results.map(({ deal, result }) => row.value(deal, result));
                      const valid = values.filter((value): value is number => value !== null && Number.isFinite(value));
                      const best =
                        row.direction && valid.length > 1
                          ? row.direction === "higher"
                            ? Math.max(...valid)
                            : Math.min(...valid)
                          : null;
                      return (
                        <tr key={row.key}>
                          <th scope="row" className="compare-sticky">
                            {row.label}
                            {row.direction && <span className="row-direction">{row.direction === "higher" ? "↑" : "↓"}</span>}
                          </th>
                          {results.map(({ deal, result }, index) => {
                            const value = values[index];
                            const isBest = best !== null && value === best && valid.filter((v) => v === best).length < results.length;
                            return (
                              <td key={deal.id} className={`num ${isBest ? "is-best" : ""}`}>
                                {isBest && <span className="best-dot" />}
                                {row.format(deal, result)}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="compare-notes">
        <Icon name="info" size={16} />
        <p>
          ตัวเลขทั้งหมดคำนวณจากสมมติฐานของแต่ละดีล (ดอกเบี้ย ระยะกู้ อัตราห้องว่าง และภาษีอาจต่างกัน) — ควรปรับให้เป็นมาตรฐานเดียวกันก่อนสรุป
          ว่า “ดีลไหนดีกว่า” และอย่าลืมว่าเงินสดที่ต้องใช้มีผลต่อขนาดความเสี่ยงที่คุณรับได้
        </p>
      </div>
    </div>
  );
}
