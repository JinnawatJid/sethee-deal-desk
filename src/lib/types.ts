export type PropertyType = "condo" | "house" | "townhouse" | "other";

export type TaxMethod = "standard" | "actual";

/** Every monetary value is in Thai Baht (THB), every percentage is 0–100. */
export interface DealInputs {
  name: string;
  propertyType: PropertyType;
  district: string;
  sizeSqm: number;
  bedrooms: number;

  // Acquisition
  price: number;
  appraisedValue: number;
  downPaymentPct: number;
  interestRatePct: number;
  loanTermYears: number;

  // Thai transfer costs
  transferFeePct: number; // 2% of appraised value
  buyerTransferSharePct: number; // 0–100, usually 100 for new condos
  stampDutyPct: number; // 0.5%
  sbtPct: number; // 3.3% (3% + local tax)
  sellerIsCompany: boolean;
  sellerHeldOver5Years: boolean;
  buyerPaysSellerTax: boolean;
  mortgageFeePct: number; // 1% of loan
  agentFeePct: number;
  buyerPaysAgent: boolean;

  renovationCost: number;
  furnishingCost: number;
  sinkingFundPerSqm: number;
  legalCost: number;
  otherAcquisitionCost: number;

  // Income
  rentMonthly: number;
  otherIncomeMonthly: number;
  vacancyPct: number;

  // Operating expenses
  camPerSqmMonthly: number;
  managementPct: number; // % of effective gross income
  maintenancePct: number; // % of effective gross income
  insuranceAnnual: number;
  propertyTaxPct: number; // % of appraised value / year
  otherOpexMonthly: number;

  // Tax & growth
  taxMethod: TaxMethod;
  otherAnnualIncome: number;
  rentGrowthPct: number;
  opexGrowthPct: number;
  appreciationPct: number;
  holdYears: number;
  sellingCostPct: number;

  notes: string;
}

export interface Deal extends DealInputs {
  id: string;
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

export interface Settings {
  defaultVacancyPct: number;
  defaultRentGrowthPct: number;
  defaultOpexGrowthPct: number;
  defaultAppreciationPct: number;
  defaultHoldYears: number;
  defaultDownPaymentPct: number;
  defaultInterestRatePct: number;
  defaultLoanTermYears: number;
  defaultSellingCostPct: number;
}

export interface ClosingCostItem {
  key: string;
  label: string;
  amount: number;
  note?: string;
}

export interface MonthlyBreakdown {
  grossRent: number;
  otherIncome: number;
  vacancyLoss: number;
  egi: number;
  opex: number;
  noi: number;
  debtService: number;
  preTaxCF: number;
  tax: number;
  afterTaxCF: number;
}

export interface Metrics {
  grossYieldPct: number;
  netYieldPct: number;
  capRatePct: number;
  cashOnCashPct: number;
  dscr: number | null;
  breakEvenOccupancyPct: number;
  paybackYears: number | null;
  irrPct: number | null;
  equityMultiple: number;
  monthlyAfterTaxCF: number;
  annualAfterTaxCF: number;
  annualPreTaxCF: number;
  pricePerSqm: number;
  loanToValuePct: number;
}

export interface YearRow {
  year: number;
  rent: number;
  egi: number;
  opex: number;
  noi: number;
  interest: number;
  principal: number;
  debtService: number;
  preTaxCF: number;
  tax: number;
  afterTaxCF: number;
  cumulativeCF: number;
  balance: number;
  propertyValue: number;
}

export type CheckStatus = "pass" | "warn" | "fail";

export interface Check {
  id: string;
  label: string;
  status: CheckStatus;
  value: string;
  target: string;
}

export interface Verdict {
  score: number; // 0–100
  grade: "strong" | "fair" | "weak";
  checks: Check[];
  headline: string;
}

export interface StressCase {
  id: string;
  label: string;
  detail: string;
  monthlyCF: number;
  dscr: number | null;
  status: "ok" | "tight" | "fail";
}

export interface DealResult {
  loan: number;
  downPayment: number;
  closingCostItems: ClosingCostItem[];
  closingCosts: number;
  totalCash: number;
  monthly: MonthlyBreakdown;
  annual: {
    egi: number;
    opex: number;
    noi: number;
    debtService: number;
    preTaxCF: number;
    tax: number;
    afterTaxCF: number;
  };
  metrics: Metrics;
  years: YearRow[];
  exit: {
    year: number;
    value: number;
    sellingCosts: number;
    balance: number;
    netProceeds: number;
  };
  verdict: Verdict;
  stress: StressCase[];
  effectiveTaxRatePct: number;
}
