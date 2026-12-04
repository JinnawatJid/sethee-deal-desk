import type {
  Check,
  DealInputs,
  DealResult,
  MonthlyBreakdown,
  StressCase,
  Verdict,
  YearRow,
} from "./types";
import { incrementalTax } from "./thaiTax";

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

const safe = (n: number, fallback = 0) => (Number.isFinite(n) ? n : fallback);
const safePct = (n: number) => clamp(safe(n), 0, 100);
const pct = (n: number) => safePct(n) / 100;

export interface AmortRow {
  month: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
}

/**
 * Standard annuity (equal total payment) mortgage, the convention used by
 * Thai retail banks for home loans. Monthly rate = annual / 12.
 */
export function annuityPayment(principal: number, annualRatePct: number, years: number): number {
  const n = Math.round(years * 12);
  if (principal <= 0 || n <= 0) return 0;
  const r = Math.max(0, annualRatePct) / 100 / 12;
  if (r === 0) return principal / n;
  const factor = Math.pow(1 + r, n);
  return (principal * r * factor) / (factor - 1);
}

export function amortization(principal: number, annualRatePct: number, years: number): AmortRow[] {
  const n = Math.max(0, Math.round(years * 12));
  if (principal <= 0 || n === 0) return [];
  const payment = annuityPayment(principal, annualRatePct, years);
  const r = Math.max(0, annualRatePct) / 100 / 12;
  const rows: AmortRow[] = [];
  let balance = principal;
  for (let month = 1; month <= n; month += 1) {
    const interest = balance * r;
    let principalPart = payment - interest;
    if (month === n) principalPart = balance;
    const paid = principalPart + interest;
    balance = Math.max(0, balance - principalPart);
    rows.push({ month, payment: paid, interest, principal: principalPart, balance });
  }
  return rows;
}

export function npv(rate: number, cashflows: readonly number[]): number {
  return cashflows.reduce((sum, cf, t) => sum + cf / Math.pow(1 + rate, t), 0);
}

/** Internal rate of return, as a percentage. Null when there is no real root. */
export function irr(cashflows: readonly number[]): number | null {
  if (cashflows.length < 2) return null;
  if (!cashflows.some((c) => c > 0) || !cashflows.some((c) => c < 0)) return null;

  let previousRate = -0.95;
  let previousValue = npv(previousRate, cashflows);
  for (let rate = -0.9; rate <= 2.0001; rate += 0.01) {
    const value = npv(rate, cashflows);
    if (Number.isFinite(value) && previousValue * value <= 0) {
      let lo = previousRate;
      let hi = rate;
      let fLo = previousValue;
      for (let i = 0; i < 200; i += 1) {
        const mid = (lo + hi) / 2;
        const fMid = npv(mid, cashflows);
        if (Math.abs(fMid) < 1e-9) return mid * 100;
        if (fLo * fMid <= 0) {
          hi = mid;
        } else {
          lo = mid;
          fLo = fMid;
        }
      }
      return ((lo + hi) / 2) * 100;
    }
    previousRate = rate;
    previousValue = value;
  }
  return null;
}

function sumRange(rows: AmortRow[], fromMonth: number, toMonth: number, key: "interest" | "principal" | "payment") {
  let total = 0;
  for (let m = fromMonth; m <= toMonth && m <= rows.length; m += 1) {
    total += rows[m - 1][key];
  }
  return total;
}

/** All of the Thai transfer taxes the buyer may have to pay. */
export function transferTaxes(d: DealInputs) {
  const price = Math.max(0, safe(d.price));
  const appraised = Math.max(0, safe(d.appraisedValue)) || price;
  const taxBase = Math.max(price, appraised);
  const sbtApplies = d.sellerIsCompany || !d.sellerHeldOver5Years;

  return {
    transferFee: appraised * pct(d.transferFeePct) * (safePct(d.buyerTransferSharePct) / 100),
    specificBusinessTax: sbtApplies ? taxBase * pct(d.sbtPct) : 0,
    stampDuty: sbtApplies ? 0 : taxBase * pct(d.stampDutyPct),
    withholdingTax: d.sellerIsCompany ? taxBase * 0.01 : 0,
    sbtApplies,
    taxBase,
  };
}

function buildClosingCosts(d: DealInputs, loan: number) {
  const price = Math.max(0, safe(d.price));
  const size = Math.max(0, safe(d.sizeSqm));
  const taxes = transferTaxes(d);
  const sellerTaxTotal = (taxes.specificBusinessTax + taxes.stampDuty) * (d.buyerPaysSellerTax ? 1 : 0);

  const items = [
    {
      key: "transferFee",
      label: "ค่าธรรมเนียมการโอน (2%)",
      amount: taxes.transferFee,
      note: "คิดจากราคาประเมิน",
    },
    {
      key: "sellerTax",
      label: taxes.sbtApplies ? "ภาษีธุรกิจเฉพาะ (3.3%)" : "อากรแสตมป์ (0.5%)",
      amount: sellerTaxTotal,
      note: d.buyerPaysSellerTax ? "ผู้ซื้อรับผิดชอบตามที่ตกลง" : "ปกติผู้ขายเป็นผู้จ่าย",
    },
    {
      key: "withholding",
      label: "ภาษีหัก ณ ที่จ่าย (1%)",
      amount: taxes.withholdingTax * (d.buyerPaysSellerTax ? 1 : 0),
      note: "เฉพาะผู้ขายนิติบุคคล",
    },
    {
      key: "mortgageFee",
      label: "ค่าจดทะเบียนจำนอง (1%)",
      amount: loan * pct(d.mortgageFeePct),
      note: "มักมีโปรโมชันเหลือ 0.01%",
    },
    {
      key: "agent",
      label: "ค่านายหน้า",
      amount: price * pct(d.agentFeePct) * (d.buyerPaysAgent ? 1 : 0),
      note: d.buyerPaysAgent ? "ผู้ซื้อเป็นผู้จ่าย" : "ปกติผู้ขายเป็นผู้จ่าย",
    },
    {
      key: "sinkingFund",
      label: "เงินกองทุนส่วนกลาง (ครั้งแรก)",
      amount: size * Math.max(0, safe(d.sinkingFundPerSqm)),
      note: "คิดตามพื้นที่ใช้สอย",
    },
    {
      key: "legal",
      label: "ค่าที่ปรึกษา / ตรวจสอบสัญญา",
      amount: Math.max(0, safe(d.legalCost)),
    },
    {
      key: "renovation",
      label: "ค่าตกแต่ง / รีโนเวท",
      amount: Math.max(0, safe(d.renovationCost)),
    },
    {
      key: "furnishing",
      label: "เฟอร์นิเจอร์และอุปกรณ์",
      amount: Math.max(0, safe(d.furnishingCost)),
    },
    {
      key: "other",
      label: "ค่าใช้จ่ายอื่น ๆ",
      amount: Math.max(0, safe(d.otherAcquisitionCost)),
    },
  ];

  return items.filter((item) => item.amount > 0);
}

function buildVerdict(metrics: DealResult["metrics"], hasLoan: boolean): Verdict {
  const checks: Check[] = [];
  const tb = (n: number) => {
    const rounded = Math.round(Math.abs(n)).toLocaleString("en-US");
    return `${n < 0 ? "−" : ""}฿${rounded}`;
  };

  let cfStatus: Check["status"] = "pass";
  if (metrics.monthlyAfterTaxCF < 0) cfStatus = metrics.monthlyAfterTaxCF > -1500 ? "warn" : "fail";
  checks.push({
    id: "cashflow",
    label: "กระแสเงินสดสุทธิต่อเดือน",
    status: cfStatus,
    value: tb(metrics.monthlyAfterTaxCF),
    target: "≥ ฿0",
  });

  let dscrStatus: Check["status"] = "pass";
  if (!hasLoan) dscrStatus = "pass";
  else if (metrics.dscr === null) dscrStatus = "warn";
  else if (metrics.dscr < 1.1) dscrStatus = "fail";
  else if (metrics.dscr < 1.25) dscrStatus = "warn";
  checks.push({
    id: "dscr",
    label: "ความสามารถชำระหนี้ (DSCR)",
    status: dscrStatus,
    value: hasLoan && metrics.dscr !== null ? `${metrics.dscr.toFixed(2)}x` : "ไม่มีหนี้",
    target: "≥ 1.25x",
  });

  let cocStatus: Check["status"] = "pass";
  if (metrics.cashOnCashPct < 3) cocStatus = "fail";
  else if (metrics.cashOnCashPct < 6) cocStatus = "warn";
  checks.push({
    id: "coc",
    label: "ผลตอบแทนเงินสด (Cash-on-Cash)",
    status: cocStatus,
    value: `${metrics.cashOnCashPct.toFixed(1)}%`,
    target: "≥ 6%",
  });

  let irrStatus: Check["status"] = "pass";
  if (metrics.irrPct === null || metrics.irrPct < 5) irrStatus = "fail";
  else if (metrics.irrPct < 10) irrStatus = "warn";
  checks.push({
    id: "irr",
    label: "IRR ตลอดอายุถือครอง",
    status: irrStatus,
    value: metrics.irrPct === null ? "คำนวณไม่ได้" : `${metrics.irrPct.toFixed(1)}%`,
    target: "≥ 10%",
  });

  let beStatus: Check["status"] = "pass";
  if (metrics.breakEvenOccupancyPct > 90) beStatus = "fail";
  else if (metrics.breakEvenOccupancyPct > 80) beStatus = "warn";
  checks.push({
    id: "breakeven",
    label: "อัตราการเข้าพักขั้นต่ำ (Break-even)",
    status: beStatus,
    value: `${metrics.breakEvenOccupancyPct.toFixed(0)}%`,
    target: "≤ 80%",
  });

  const score = checks.reduce((sum, c) => sum + (c.status === "pass" ? 20 : c.status === "warn" ? 10 : 0), 0);
  const grade: Verdict["grade"] = score >= 80 ? "strong" : score >= 55 ? "fair" : "weak";
  const headline =
    grade === "strong"
      ? "ดีลนี้ผ่านเกณฑ์พื้นฐาน"
      : grade === "fair"
        ? "พอไปได้ แต่มีจุดที่ต้องเจรจา"
        : "ความเสี่ยงสูง ควรเจรจาหรือผ่านดีลนี้";

  return { score, grade, checks, headline };
}

function computeCore(d: DealInputs): Omit<DealResult, "stress"> {
  const price = Math.max(0, safe(d.price));
  const appraised = Math.max(0, safe(d.appraisedValue)) || price;
  const size = Math.max(0, safe(d.sizeSqm));
  const holdYears = Math.max(1, Math.min(40, Math.round(safe(d.holdYears, 10))));
  const term = Math.max(0, Math.min(40, Math.round(safe(d.loanTermYears, 30))));
  const rate = Math.max(0, safe(d.interestRatePct));
  const downPct = safePct(d.downPaymentPct);
  const loan = price * (1 - downPct / 100);
  const downPayment = price - loan;

  const schedule = amortization(loan, rate, term);
  const monthlyPayment = schedule[0]?.payment ?? 0;
  const annualDebtService = monthlyPayment * 12;
  const interestYear1 = sumRange(schedule, 1, 12, "interest");

  const closingCostItems = buildClosingCosts(d, loan);
  const closingCosts = closingCostItems.reduce((sum, item) => sum + item.amount, 0);
  const totalCash = downPayment + closingCosts;

  const rent = Math.max(0, safe(d.rentMonthly));
  const otherIncome = Math.max(0, safe(d.otherIncomeMonthly));
  const potentialRent = (rent + otherIncome) * 12;
  const vacancyLoss = potentialRent * pct(d.vacancyPct);
  const egi = potentialRent - vacancyLoss;

  const baseOpex =
    size * Math.max(0, safe(d.camPerSqmMonthly)) * 12 +
    egi * pct(d.managementPct) +
    egi * pct(d.maintenancePct) +
    Math.max(0, safe(d.insuranceAnnual)) +
    appraised * pct(d.propertyTaxPct) +
    Math.max(0, safe(d.otherOpexMonthly)) * 12;

  const noi = egi - baseOpex;
  const preTaxCF = noi - annualDebtService;

  const taxableIncome =
    d.taxMethod === "standard" ? egi * 0.7 : Math.max(0, egi - baseOpex - interestYear1);
  const tax = incrementalTax(taxableIncome, Math.max(0, safe(d.otherAnnualIncome)));
  const afterTaxCF = preTaxCF - tax;

  const rentGrowth = safe(d.rentGrowthPct) / 100;
  const opexGrowth = safe(d.opexGrowthPct) / 100;
  const appreciation = safe(d.appreciationPct) / 100;

  const years: YearRow[] = [];
  let balance = loan;
  let cumulativeCF = 0;
  for (let year = 1; year <= holdYears; year += 1) {
    const growth = Math.pow(1 + rentGrowth, year - 1);
    const potential = (rent + otherIncome) * 12 * growth;
    const loss = potential * pct(d.vacancyPct);
    const yearEgi = potential - loss;
    const yearOpex = baseOpex * Math.pow(1 + opexGrowth, year - 1);
    const yearNoi = yearEgi - yearOpex;
    const fromMonth = (year - 1) * 12 + 1;
    const toMonth = year * 12;
    const interest = sumRange(schedule, fromMonth, toMonth, "interest");
    const principal = sumRange(schedule, fromMonth, toMonth, "principal");
    const debtService = interest + principal;
    const yearPreTax = yearNoi - debtService;
    const yearTaxable = d.taxMethod === "standard" ? yearEgi * 0.7 : Math.max(0, yearEgi - yearOpex - interest);
    const yearTax = incrementalTax(yearTaxable, Math.max(0, safe(d.otherAnnualIncome)));
    const yearAfterTax = yearPreTax - yearTax;
    cumulativeCF += yearAfterTax;
    balance = schedule[Math.min(toMonth, schedule.length) - 1]?.balance ?? 0;
    years.push({
      year,
      rent: potential,
      egi: yearEgi,
      opex: yearOpex,
      noi: yearNoi,
      interest,
      principal,
      debtService,
      preTaxCF: yearPreTax,
      tax: yearTax,
      afterTaxCF: yearAfterTax,
      cumulativeCF,
      balance,
      propertyValue: price * Math.pow(1 + appreciation, year),
    });
  }

  const exitValue = price * Math.pow(1 + appreciation, holdYears);
  const sellingCosts = exitValue * pct(d.sellingCostPct);
  const exitBalance = years[years.length - 1]?.balance ?? 0;
  const netProceeds = exitValue - sellingCosts - exitBalance;

  const cashflows = [-totalCash, ...years.map((row) => row.afterTaxCF)];
  cashflows[cashflows.length - 1] += netProceeds;
  const irrPct = irr(cashflows);

  const totalDistributions = years.reduce((sum, row) => sum + row.afterTaxCF, 0) + netProceeds;
  const equityMultiple = totalCash > 0 ? totalDistributions / totalCash : 0;

  let paybackYears: number | null = null;
  let running = 0;
  for (const row of years) {
    running += row.afterTaxCF;
    if (running >= totalCash && totalCash > 0) {
      paybackYears = row.year;
      break;
    }
  }

  const monthly: MonthlyBreakdown = {
    grossRent: rent,
    otherIncome,
    vacancyLoss: vacancyLoss / 12,
    egi: egi / 12,
    opex: baseOpex / 12,
    noi: noi / 12,
    debtService: annualDebtService / 12,
    preTaxCF: preTaxCF / 12,
    tax: tax / 12,
    afterTaxCF: afterTaxCF / 12,
  };

  const metrics = {
    grossYieldPct: price > 0 ? (rent * 12 * 100) / price : 0,
    netYieldPct: price + closingCosts > 0 ? (noi * 100) / (price + closingCosts) : 0,
    capRatePct: price > 0 ? (noi * 100) / price : 0,
    cashOnCashPct: totalCash > 0 ? (afterTaxCF * 100) / totalCash : 0,
    dscr: annualDebtService > 0 ? noi / annualDebtService : null,
    breakEvenOccupancyPct: potentialRent > 0 ? ((baseOpex + annualDebtService) * 100) / potentialRent : 0,
    paybackYears,
    irrPct,
    equityMultiple,
    monthlyAfterTaxCF: afterTaxCF / 12,
    annualAfterTaxCF: afterTaxCF,
    annualPreTaxCF: preTaxCF,
    pricePerSqm: size > 0 ? price / size : 0,
    loanToValuePct: price > 0 ? (loan * 100) / price : 0,
  };

  const verdict = buildVerdict(metrics, loan > 0);

  return {
    loan,
    downPayment,
    closingCostItems,
    closingCosts,
    totalCash,
    monthly,
    annual: {
      egi,
      opex: baseOpex,
      noi,
      debtService: annualDebtService,
      preTaxCF,
      tax,
      afterTaxCF,
    },
    metrics,
    years,
    exit: {
      year: holdYears,
      value: exitValue,
      sellingCosts,
      balance: exitBalance,
      netProceeds,
    },
    verdict,
    effectiveTaxRatePct: egi > 0 ? (tax * 100) / egi : 0,
  };
}

function stressCase(id: string, label: string, detail: string, result: Omit<DealResult, "stress">): StressCase {
  const dscr = result.metrics.dscr;
  const status: StressCase["status"] =
    result.metrics.monthlyAfterTaxCF < 0 ? "fail" : dscr !== null && dscr < 1.1 ? "tight" : "ok";
  return {
    id,
    label,
    detail,
    monthlyCF: result.metrics.monthlyAfterTaxCF,
    dscr,
    status,
  };
}

export function computeDeal(d: DealInputs): DealResult {
  const core = computeCore(d);
  const rate = Math.max(0, safe(d.interestRatePct));
  const repair = 150_000;

  const stress: StressCase[] = [
    stressCase("rate", "ดอกเบี้ย +2%", "ทดสอบความเสี่ยงดอกเบี้ยปรับขึ้นหรือรีไฟแนนซ์", computeCore({ ...d, interestRatePct: rate + 2 })),
    stressCase("rent", "ค่าเช่า −15%", "ตลาดเช่าอ่อนตัวหรือต่อรองราคาไม่ได้", computeCore({ ...d, rentMonthly: Math.max(0, safe(d.rentMonthly) * 0.85) })),
    stressCase("vacancy", "ว่าง 6 เดือน/ปี", "หาผู้เช่าไม่ได้ครึ่งปี", computeCore({ ...d, vacancyPct: 50 })),
  ];

  const repaiCore = computeCore({ ...d });
  const repairCF = repaiCore.metrics.monthlyAfterTaxCF - repair / 12;
  stress.push({
    id: "repair",
    label: "ซ่อมใหญ่ ฿150,000",
    detail: "หลังคา/แอร์/ระบบน้ำ ในปีแรก",
    monthlyCF: repairCF,
    dscr: repaiCore.metrics.dscr,
    status: repairCF >= 0 ? "ok" : "fail",
  });

  return { ...core, stress };
}
