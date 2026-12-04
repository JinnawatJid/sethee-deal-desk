import type { ReactNode } from "react";
import type { Deal, DealInputs, DealResult } from "../lib/types";
import { formatPct, formatTHB, compactTHB } from "../lib/format";
import { NumberField, PercentField, RangeField, Segmented, SelectField, TextField, Toggle } from "./ui";
import { Icon } from "./Icon";

function Section({
  no,
  title,
  sub,
  summary,
  children,
  defaultOpen = false,
}: {
  no: string;
  title: string;
  sub: string;
  summary: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details className="card form-card" open={defaultOpen}>
      <summary className="form-summary">
        <span className="step">{no}</span>
        <span className="form-summary-text">
          <span className="form-summary-title">{title}</span>
          <span className="form-summary-sub">{sub}</span>
        </span>
        <span className="form-summary-value num">{summary}</span>
        <Icon name="chevron-down" size={18} className="summary-chevron" />
      </summary>
      <div className="form-body">{children}</div>
    </details>
  );
}

export function DealForm({
  value,
  onChange,
  result,
}: {
  value: Deal;
  onChange: (patch: Partial<DealInputs>) => void;
  result: DealResult;
}) {
  const set = <K extends keyof DealInputs>(key: K) => (next: DealInputs[K]) => onChange({ [key]: next } as Partial<DealInputs>);

  return (
    <div className="form-stack">
      <Section
        no="01"
        title="ข้อมูลทรัพย์"
        sub="ชื่อและทำเลที่คุณจะจำได้ในอีก 5 ปี"
        summary={value.district || "ยังไม่ระบุทำเล"}
        defaultOpen
      >
        <TextField label="ชื่อดีล / โครงการ" value={value.name} onChange={set("name")} placeholder="เช่น คอนโด 1 นอน · อ่อนนุช" />
        <div className="grid-2">
          <SelectField
            label="ประเภททรัพย์"
            value={value.propertyType}
            onChange={set("propertyType")}
            options={[
              { value: "condo", label: "คอนโดมิเนียม" },
              { value: "house", label: "บ้านเดี่ยว" },
              { value: "townhouse", label: "ทาวน์เฮาส์ / ทาวน์โฮม" },
              { value: "other", label: "อื่น ๆ" },
            ]}
          />
          <TextField label="ทำเล / เขต" value={value.district} onChange={set("district")} placeholder="เช่น อ่อนนุช, กรุงเทพฯ" />
        </div>
        <div className="grid-3">
          <NumberField label="พื้นที่ใช้สอย" value={value.sizeSqm} onChange={set("sizeSqm")} suffix="ตร.ม." decimals max={2000} />
          <NumberField label="ห้องนอน" value={value.bedrooms} onChange={set("bedrooms")} suffix="ห้อง" max={20} />
          <div className="field">
            <span className="field-label">ราคาต่อ ตร.ม.</span>
            <div className="readout num">{formatTHB(result.metrics.pricePerSqm)}</div>
          </div>
        </div>
      </Section>

      <Section
        no="02"
        title="ราคาและสินเชื่อ"
        sub="เงินสดที่ต้องใช้ และภาระที่ต้องแบกทุกเดือน"
        summary={compactTHB(result.loan)}
        defaultOpen
      >
        <div className="grid-2">
          <NumberField label="ราคาซื้อขาย" value={value.price} onChange={set("price")} suffix="บาท" max={500_000_000} />
          <NumberField
            label="ราคาประเมิน"
            value={value.appraisedValue}
            onChange={set("appraisedValue")}
            suffix="บาท"
            max={500_000_000}
            hint="ใช้เป็นฐานค่าโอนและภาษีที่ดิน"
          />
        </div>

        <RangeField
          label="เงินดาวน์"
          value={value.downPaymentPct}
          onChange={set("downPaymentPct")}
          min={0}
          max={100}
          step={5}
          display={`${formatPct(value.downPaymentPct, 0)} · ${compactTHB(result.downPayment)}`}
          hint="ยิ่งดาวน์สูง กระแสเงินสดยิ่งปลอดภัย แต่ผลตอบแทนต่อเงินลงทุนอาจต่ำลง"
        />

        <div className="grid-3">
          <PercentField label="ดอกเบี้ยเงินกู้" value={value.interestRatePct} onChange={set("interestRatePct")} max={20} hint="อัตราตลาด MRR ประมาณ 6.5–7.5%" />
          <NumberField label="ระยะเวลากู้" value={value.loanTermYears} onChange={set("loanTermYears")} suffix="ปี" min={1} max={40} />
          <div className="field">
            <span className="field-label">ค่างวดโดยประมาณ</span>
            <div className="readout num">{formatTHB(result.monthly.debtService)}</div>
            <p className="field-hint">ต่อเดือน แบบเงินงวดคงที่</p>
          </div>
        </div>

        <div className="mini-summary">
          <div>
            <span>วงเงินกู้</span>
            <strong className="num">{formatTHB(result.loan)}</strong>
          </div>
          <div>
            <span>เงินดาวน์</span>
            <strong className="num">{formatTHB(result.downPayment)}</strong>
          </div>
          <div>
            <span>LTV</span>
            <strong className="num">{formatPct(result.metrics.loanToValuePct, 0)}</strong>
          </div>
        </div>
      </Section>

      <Section
        no="03"
        title="ต้นทุนการซื้อ"
        sub="เงินที่หายไปก่อนคุณจะได้รับค่าเช่างวดแรก"
        summary={compactTHB(result.totalCash)}
        defaultOpen
      >
        <div className="grid-2">
          <PercentField label="ค่าธรรมเนียมการโอน" value={value.transferFeePct} onChange={set("transferFeePct")} max={5} hint="ปกติ 2% ของราคาประเมิน" />
          <div className="field">
            <span className="field-label">ส่วนแบ่งค่าโอนของผู้ซื้อ</span>
            <Segmented
              value={String(value.buyerTransferSharePct)}
              onChange={(next) => onChange({ buyerTransferSharePct: Number(next) })}
              options={[
                { value: "100", label: "ผู้ซื้อจ่าย" },
                { value: "50", label: "แบ่งครึ่ง" },
                { value: "0", label: "ผู้ขายจ่าย" },
              ]}
            />
          </div>
        </div>

        <div className="grid-3">
          <PercentField label="ค่าจดทะเบียนจำนอง" value={value.mortgageFeePct} onChange={set("mortgageFeePct")} max={2} hint="ปกติ 1% ของวงเงินกู้" />
          <PercentField label="ค่านายหน้า" value={value.agentFeePct} onChange={set("agentFeePct")} max={10} hint="ปกติ 2–3% ของราคา" />
          <div className="field">
            <span className="field-label">ผู้ซื้อจ่ายค่านายหน้า</span>
            <Segmented
              value={value.buyerPaysAgent ? "yes" : "no"}
              onChange={(next) => onChange({ buyerPaysAgent: next === "yes" })}
              options={[
                { value: "no", label: "ไม่ (ผู้ขายจ่าย)" },
                { value: "yes", label: "ใช่" },
              ]}
            />
          </div>
        </div>

        <div className="subblock">
          <div className="subblock-head">
            <span>ภาษีฝั่งผู้ขาย</span>
            <span className="subblock-hint">เปิดใช้เมื่อคุณตกลงรับผิดชอบแทนผู้ขาย</span>
          </div>
          <Toggle
            label="ผู้ซื้อรับผิดชอบภาษีฝั่งผู้ขาย"
            checked={value.buyerPaysSellerTax}
            onChange={set("buyerPaysSellerTax")}
            hint="รวมภาษีธุรกิจเฉพาะ/อากรแสตมป์ และภาษีหัก ณ ที่จ่าย"
          />
          <div className="grid-2">
            <Toggle label="ผู้ขายเป็นนิติบุคคล" checked={value.sellerIsCompany} onChange={set("sellerIsCompany")} hint="มีผลต่อภาษีหัก ณ ที่จ่าย 1%" />
            <Toggle
              label="ผู้ขายถือครองเกิน 5 ปี"
              checked={value.sellerHeldOver5Years}
              onChange={set("sellerHeldOver5Years")}
              hint="ถ้าเกิน 5 ปี จะเสียอากรแสตมป์แทน SBT"
            />
          </div>
        </div>

        <div className="grid-2">
          <NumberField label="เงินกองทุนส่วนกลาง" value={value.sinkingFundPerSqm} onChange={set("sinkingFundPerSqm")} suffix="บาท/ตร.ม." max={5000} hint="จ่ายครั้งแรกตอนโอน" />
          <NumberField label="ค่าตกแต่ง / รีโนเวท" value={value.renovationCost} onChange={set("renovationCost")} suffix="บาท" max={20_000_000} />
          <NumberField label="เฟอร์นิเจอร์และอุปกรณ์" value={value.furnishingCost} onChange={set("furnishingCost")} suffix="บาท" max={20_000_000} />
          <NumberField label="ค่าที่ปรึกษา / ตรวจสัญญา" value={value.legalCost} onChange={set("legalCost")} suffix="บาท" max={5_000_000} />
        </div>
        <NumberField label="ค่าใช้จ่ายอื่น ๆ ในการซื้อ" value={value.otherAcquisitionCost} onChange={set("otherAcquisitionCost")} suffix="บาท" max={20_000_000} />
      </Section>

      <Section
        no="04"
        title="รายได้ค่าเช่า"
        sub="ใช้ค่าเช่าที่ตลาดจ่ายจริง ไม่ใช่ที่คุณหวังว่าจะได้"
        summary={`${formatTHB(value.rentMonthly)}/เดือน`}
      >
        <div className="grid-2">
          <NumberField label="ค่าเช่าที่คาดหวัง" value={value.rentMonthly} onChange={set("rentMonthly")} suffix="บาท/เดือน" max={5_000_000} />
          <NumberField label="รายได้อื่น ๆ" value={value.otherIncomeMonthly} onChange={set("otherIncomeMonthly")} suffix="บาท/เดือน" max={1_000_000} hint="เช่น ค่าที่จอด ค่าเน็ต" />
        </div>
        <RangeField
          label="อัตราห้องว่าง"
          value={value.vacancyPct}
          onChange={set("vacancyPct")}
          min={0}
          max={40}
          step={1}
          display={formatPct(value.vacancyPct, 0)}
          hint="ค่าเฉลี่ยตลาดกรุงเทพฯ อยู่ราว 5–10% ต่อปี"
        />
        <PercentField label="การเติบโตของค่าเช่า" value={value.rentGrowthPct} onChange={set("rentGrowthPct")} max={20} hint="ต่อปี ใช้ 2–3% เป็นสมมติฐานอนุรักษ์นิยม" />
      </Section>

      <Section
        no="05"
        title="ค่าใช้จ่ายดำเนินงาน"
        sub="ค่าใช้จ่ายที่ต้องจ่ายแม้ไม่มีคนเช่า"
        summary={`${formatTHB(result.monthly.opex)}/เดือน`}
      >
        <div className="grid-2">
          <NumberField label="ค่าส่วนกลาง" value={value.camPerSqmMonthly} onChange={set("camPerSqmMonthly")} suffix="บาท/ตร.ม./เดือน" max={500} />
          <NumberField label="ประกันอสังหาฯ" value={value.insuranceAnnual} onChange={set("insuranceAnnual")} suffix="บาท/ปี" max={1_000_000} />
          <PercentField label="ค่าบริหารจัดการ" value={value.managementPct} onChange={set("managementPct")} max={30} hint="% ของรายได้ค่าเช่าที่จัดเก็บได้" />
          <PercentField label="ค่าซ่อมบำรุง" value={value.maintenancePct} onChange={set("maintenancePct")} max={30} hint="% ของรายได้ค่าเช่าที่จัดเก็บได้" />
          <PercentField label="ภาษีที่ดินและสิ่งปลูกสร้าง" value={value.propertyTaxPct} onChange={set("propertyTaxPct")} max={2} hint="โดยประมาณ 0.1% ของราคาประเมิน" />
          <NumberField label="ค่าใช้จ่ายอื่น ๆ" value={value.otherOpexMonthly} onChange={set("otherOpexMonthly")} suffix="บาท/เดือน" max={1_000_000} />
        </div>
        <PercentField label="การเติบโตของค่าใช้จ่าย" value={value.opexGrowthPct} onChange={set("opexGrowthPct")} max={20} hint="ต่อปี ใช้ 3% เป็นค่ากลาง" />
      </Section>

      <Section
        no="06"
        title="ภาษีและแผนออก"
        sub="กำหนดจุดที่คุณจะขาย และวิธีคิดภาษีเงินได้ค่าเช่า"
        summary={`ถือ ${value.holdYears} ปี`}
      >
        <div className="field">
          <span className="field-label">วิธีหักค่าใช้จ่ายภาษีเงินได้</span>
          <Segmented
            value={value.taxMethod}
            onChange={set("taxMethod")}
            options={[
              { value: "standard", label: "เหมาจ่าย 30%" },
              { value: "actual", label: "หักตามจริง" },
            ]}
          />
          <p className="field-hint">
            {value.taxMethod === "standard"
              ? "คำนวณจาก 70% ของรายได้ค่าเช่า ไม่ต้องมีหลักฐานค่าใช้จ่าย"
              : "หักค่าใช้จ่ายจริงและดอกเบี้ยเงินกู้ ต้องเก็บหลักฐานครบ"}
          </p>
        </div>
        <div className="grid-2">
          <NumberField
            label="รายได้อื่นต่อปี (เพื่อคิดภาษีขั้นบันได)"
            value={value.otherAnnualIncome}
            onChange={set("otherAnnualIncome")}
            suffix="บาท"
            max={100_000_000}
            hint="ใส่ 0 หากต้องการดูภาษีเฉพาะจากค่าเช่า"
          />
          <NumberField label="ระยะเวลาถือครอง" value={value.holdYears} onChange={set("holdYears")} suffix="ปี" min={1} max={40} />
          <PercentField label="การเพิ่มขึ้นของราคาทรัพย์" value={value.appreciationPct} onChange={set("appreciationPct")} max={20} hint="ต่อปี ใช้ 2–3% เป็นสมมติฐานอนุรักษ์นิยม" />
          <PercentField label="ค่าใช้จ่ายตอนขาย" value={value.sellingCostPct} onChange={set("sellingCostPct")} max={15} hint="ค่านายหน้า ค่าโอน และภาษีฝั่งขาย" />
        </div>
      </Section>

      <details className="card form-card">
        <summary className="form-summary">
          <span className="step">07</span>
          <span className="form-summary-text">
            <span className="form-summary-title">บันทึกของดีลนี้</span>
            <span className="form-summary-sub">สิ่งที่คุณเห็นหน้างาน หรือข้อต่อรองที่ต้องจำ</span>
          </span>
          <Icon name="chevron-down" size={18} className="summary-chevron" />
        </summary>
        <div className="form-body">
          <div className="field">
            <label className="field-label" htmlFor="deal-notes">
              หมายเหตุ
            </label>
            <textarea
              id="deal-notes"
              className="input textarea"
              rows={4}
              value={value.notes}
              placeholder="เช่น ผู้ขายยอมออกค่าโอน, ห้องหันตะวันออก, ต้องเปลี่ยนแอร์ภายใน 2 ปี"
              onChange={(event) => onChange({ notes: event.target.value })}
            />
          </div>
        </div>
      </details>
    </div>
  );
}
