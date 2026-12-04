import type { Deal, DealInputs, Settings } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  defaultVacancyPct: 5,
  defaultRentGrowthPct: 3,
  defaultOpexGrowthPct: 3,
  defaultAppreciationPct: 3,
  defaultHoldYears: 10,
  defaultDownPaymentPct: 20,
  defaultInterestRatePct: 6.5,
  defaultLoanTermYears: 30,
  defaultSellingCostPct: 3,
};

export function uid(prefix = "deal"): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${random}`;
}

export function createDefaultDeal(settings: Settings, overrides: Partial<DealInputs> = {}): Deal {
  const now = new Date().toISOString();
  return {
    id: uid(),
    createdAt: now,
    updatedAt: now,
    name: "ดีลใหม่",
    propertyType: "condo",
    district: "",
    sizeSqm: 35,
    bedrooms: 1,

    price: 3_000_000,
    appraisedValue: 2_900_000,
    downPaymentPct: settings.defaultDownPaymentPct,
    interestRatePct: settings.defaultInterestRatePct,
    loanTermYears: settings.defaultLoanTermYears,

    transferFeePct: 2,
    buyerTransferSharePct: 100,
    stampDutyPct: 0.5,
    sbtPct: 3.3,
    sellerIsCompany: false,
    sellerHeldOver5Years: true,
    buyerPaysSellerTax: false,
    mortgageFeePct: 1,
    agentFeePct: 2.5,
    buyerPaysAgent: false,

    renovationCost: 0,
    furnishingCost: 120_000,
    sinkingFundPerSqm: 500,
    legalCost: 10_000,
    otherAcquisitionCost: 0,

    rentMonthly: 15_000,
    otherIncomeMonthly: 0,
    vacancyPct: settings.defaultVacancyPct,

    camPerSqmMonthly: 40,
    managementPct: 5,
    maintenancePct: 5,
    insuranceAnnual: 6_000,
    propertyTaxPct: 0.1,
    otherOpexMonthly: 0,

    taxMethod: "standard",
    otherAnnualIncome: 0,
    rentGrowthPct: settings.defaultRentGrowthPct,
    opexGrowthPct: settings.defaultOpexGrowthPct,
    appreciationPct: settings.defaultAppreciationPct,
    holdYears: settings.defaultHoldYears,
    sellingCostPct: settings.defaultSellingCostPct,

    notes: "",
    ...overrides,
  };
}

export function createSampleDeals(settings: Settings): Deal[] {
  const now = new Date().toISOString();
  const condo = createDefaultDeal(settings, {
    name: "คอนโด 1 นอน · อ่อนนุช",
    propertyType: "condo",
    district: "อ่อนนุช, กรุงเทพฯ",
    sizeSqm: 32,
    bedrooms: 1,
    price: 2_950_000,
    appraisedValue: 2_800_000,
    downPaymentPct: 25,
    interestRatePct: 6.3,
    rentMonthly: 15_500,
    camPerSqmMonthly: 42,
    insuranceAnnual: 5_000,
    furnishingCost: 100_000,
    legalCost: 8_000,
    notes: "ใกล้ BTS อ่อนนุช — ตัวอย่างข้อมูลสำหรับทดลองใช้ ไม่ใช่ข้อมูลตลาดจริง",
  });
  condo.id = "sample_condo";
  condo.isSample = true;
  condo.createdAt = now;
  condo.updatedAt = now;

  const townhouse = createDefaultDeal(settings, {
    name: "ทาวน์เฮาส์ 2 ชั้น · รังสิต",
    propertyType: "townhouse",
    district: "รังสิต, ปทุมธานี",
    sizeSqm: 80,
    bedrooms: 3,
    price: 1_950_000,
    appraisedValue: 1_900_000,
    downPaymentPct: 30,
    interestRatePct: 6.3,
    rentMonthly: 14_500,
    camPerSqmMonthly: 0,
    maintenancePct: 8,
    insuranceAnnual: 7_000,
    sinkingFundPerSqm: 0,
    renovationCost: 20_000,
    furnishingCost: 30_000,
    legalCost: 8_000,
    notes: "ใกล้มหาวิทยาลัยและทางด่วน — ตัวอย่างข้อมูลสำหรับทดลองใช้ ไม่ใช่ข้อมูลตลาดจริง",
  });
  townhouse.id = "sample_townhouse";
  townhouse.isSample = true;
  townhouse.createdAt = now;
  townhouse.updatedAt = now;

  return [condo, townhouse];
}
