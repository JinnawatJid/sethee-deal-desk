import type { YearRow } from "../lib/types";
import { compactTHB, formatTHB } from "../lib/format";

export function CashflowChart({ years }: { years: YearRow[] }) {
  const width = 760;
  const height = 250;
  const pad = { top: 18, right: 54, bottom: 30, left: 58 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const annual = years.map((row) => row.afterTaxCF);
  const cumulative = years.map((row) => row.cumulativeCF);
  const annualMax = Math.max(0, ...annual);
  const annualMin = Math.min(0, ...annual);
  const cumMax = Math.max(0, ...cumulative);
  const cumMin = Math.min(0, ...cumulative);

  const annualSpan = annualMax - annualMin || 1;
  const cumSpan = cumMax - cumMin || 1;

  const x = (index: number) => pad.left + (plotW / years.length) * (index + 0.5);
  const yAnnual = (value: number) => pad.top + plotH - ((value - annualMin) / annualSpan) * plotH;
  const yCum = (value: number) => pad.top + plotH - ((value - cumMin) / cumSpan) * plotH;
  const zeroY = yAnnual(0);
  const barWidth = Math.min(42, (plotW / years.length) * 0.52);

  const ticks = 4;
  const leftTicks = Array.from({ length: ticks + 1 }, (_, i) => annualMin + (annualSpan / ticks) * i);
  const rightTicks = Array.from({ length: ticks + 1 }, (_, i) => cumMin + (cumSpan / ticks) * i);

  const linePoints = years.map((row, index) => `${x(index)},${yCum(row.cumulativeCF)}`).join(" ");

  return (
    <div className="chart">
      <div className="chart-legend">
        <span className="legend-item">
          <span className="legend-swatch legend-swatch--bar" /> กระแสเงินสดสุทธิ/ปี
        </span>
        <span className="legend-item">
          <span className="legend-swatch legend-swatch--line" /> เงินสะสม (แกนขวา)
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label="กราฟกระแสเงินสดและเงินสะสมตลอดอายุถือครอง">
        {leftTicks.map((tick, index) => (
          <g key={`l-${index}`}>
            <line x1={pad.left} x2={width - pad.right} y1={yAnnual(tick)} y2={yAnnual(tick)} className="chart-grid" />
            <text x={pad.left - 10} y={yAnnual(tick) + 4} textAnchor="end" className="chart-axis">
              {compactTHB(tick)}
            </text>
          </g>
        ))}

        {rightTicks.map((tick, index) => (
          <text key={`r-${index}`} x={width - pad.right + 10} y={yCum(tick) + 4} className="chart-axis chart-axis--gold">
            {compactTHB(tick)}
          </text>
        ))}

        {years.map((row, index) => {
          const y = row.afterTaxCF >= 0 ? yAnnual(row.afterTaxCF) : zeroY;
          const barHeight = Math.abs(yAnnual(row.afterTaxCF) - zeroY);
          return (
            <g key={row.year}>
              <rect
                x={x(index) - barWidth / 2}
                y={y}
                width={barWidth}
                height={Math.max(1, barHeight)}
                rx={3}
                className={row.afterTaxCF >= 0 ? "chart-bar chart-bar--pos" : "chart-bar chart-bar--neg"}
              >
                <title>{`ปี ${row.year}: กระแสเงินสด ${formatTHB(row.afterTaxCF)} · สะสม ${formatTHB(row.cumulativeCF)}`}</title>
              </rect>
              <text x={x(index)} y={height - 10} textAnchor="middle" className="chart-axis">
                {row.year}
              </text>
            </g>
          );
        })}

        <line x1={pad.left} x2={width - pad.right} y1={zeroY} y2={zeroY} className="chart-zero" />
        <polyline points={linePoints} className="chart-line" />
        {years.map((row, index) => (
          <circle key={`c-${row.year}`} cx={x(index)} cy={yCum(row.cumulativeCF)} r={2.6} className="chart-dot">
            <title>{`สะสมปี ${row.year}: ${formatTHB(row.cumulativeCF)}`}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}

export function CostBar({ items }: { items: Array<{ label: string; amount: number; color: string }> }) {
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  if (total <= 0) return null;
  return (
    <div className="cost-bar">
      <div className="cost-bar-track" role="img" aria-label="สัดส่วนเงินสดที่ต้องใช้">
        {items.map((item) => (
          <span
            key={item.label}
            className="cost-bar-segment"
            style={{ width: `${(item.amount / total) * 100}%`, background: item.color }}
            title={`${item.label}: ${formatTHB(item.amount)}`}
          />
        ))}
      </div>
      <ul className="cost-legend">
        {items.map((item) => (
          <li key={item.label}>
            <span className="legend-dot" style={{ background: item.color }} />
            <span className="cost-legend-label">{item.label}</span>
            <span className="cost-legend-value num">{formatTHB(item.amount)}</span>
            <span className="cost-legend-pct num">{((item.amount / total) * 100).toFixed(0)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SensitivityGrid({
  rentSteps,
  rateSteps,
  values,
  unit,
}: {
  rentSteps: number[];
  rateSteps: number[];
  values: number[][];
  unit: "thb" | "pct";
}) {
  const flat = values.flat();
  const maxAbs = Math.max(1, ...flat.map((value) => Math.abs(value)));

  return (
    <div className="heatmap-wrap">
      <table className="table heatmap">
        <thead>
          <tr>
            <th scope="col" className="heatmap-corner">
              ค่าเช่า ↓ / ดอกเบี้ย →
            </th>
            {rateSteps.map((rate) => (
              <th key={rate} scope="col" className="num">
                {rate.toFixed(1)}%
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {values.map((row, rowIndex) => (
            <tr key={rentSteps[rowIndex]}>
              <th scope="row">
                {rentSteps[rowIndex] > 0 ? `+${rentSteps[rowIndex]}` : rentSteps[rowIndex]}%
              </th>
              {row.map((value, colIndex) => {
                const intensity = Math.min(1, Math.abs(value) / maxAbs);
                const positive = value >= 0;
                const alpha = 0.08 + intensity * 0.55;
                return (
                  <td
                    key={`${rowIndex}-${colIndex}`}
                    className={`num heat-cell ${positive ? "is-pos" : "is-neg"}`}
                    style={{
                      background: positive ? `rgba(14, 122, 85, ${alpha})` : `rgba(170, 61, 44, ${alpha})`,
                      color: intensity > 0.62 ? "#fff" : undefined,
                    }}
                  >
                    {unit === "thb"
                      ? `${value < 0 ? "−" : ""}${Math.abs(Math.round(value)).toLocaleString("en-US")}`
                      : `${value.toFixed(1)}%`}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
