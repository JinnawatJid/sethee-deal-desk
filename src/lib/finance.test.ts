import { describe, expect, it } from "vitest";
import { amortization, annuityPayment, computeDeal, irr, npv, transferTaxes } from "./finance";
import { progressiveTax } from "./thaiTax";
import { createDefaultDeal, DEFAULT_SETTINGS } from "./defaults";

const baseDeal = createDefaultDeal(DEFAULT_SETTINGS, {
  price: 3_000_000,
  appraisedValue: 2_900_000,
  downPaymentPct: 20,
  interestRatePct: 6.5,
  loanTermYears: 30,
  rentMonthly: 15_000,
  camPerSqmMonthly: 40,
  sizeSqm: 35,
  holdYears: 10,
});

describe("annuity mortgage", () => {
  it("matches the standard annuity payment", () => {
    // 1,000,000 THB, 7% p.a., 30 years -> 6,653.02 THB / month
    expect(annuityPayment(1_000_000, 7, 30)).toBeCloseTo(6653.02, 1);
  });

  it("handles a zero-interest loan", () => {
    expect(annuityPayment(1_200_000, 0, 30)).toBeCloseTo(3333.33, 1);
  });

  it("returns 0 when there is no loan", () => {
    expect(annuityPayment(0, 6.5, 30)).toBe(0);
    expect(amortization(0, 6.5, 30)).toHaveLength(0);
  });

  it("amortises to a zero balance and returns the full principal", () => {
    const rows = amortization(2_400_000, 6.5, 30);
    expect(rows).toHaveLength(360);
    expect(rows.at(-1)?.balance).toBeCloseTo(0, 6);
    const principal = rows.reduce((sum, row) => sum + row.principal, 0);
    expect(principal).toBeCloseTo(2_400_000, 2);
    expect(rows[0].interest).toBeGreaterThan(rows[0].principal);
  });
});

describe("Thai progressive tax", () => {
  it("is zero below the threshold", () => {
    expect(progressiveTax(0)).toBe(0);
    expect(progressiveTax(150_000)).toBe(0);
    expect(progressiveTax(-10)).toBe(0);
  });

  it("computes each bracket boundary", () => {
    expect(progressiveTax(300_000)).toBeCloseTo(7_500, 6);
    expect(progressiveTax(500_000)).toBeCloseTo(27_500, 6);
    expect(progressiveTax(1_000_000)).toBeCloseTo(115_000, 6);
    expect(progressiveTax(2_000_000)).toBeCloseTo(365_000, 6);
    expect(progressiveTax(6_000_000)).toBeCloseTo(1_615_000, 6);
  });
});

describe("IRR", () => {
  it("solves a simple one-period return", () => {
    expect(irr([-100, 110])).toBeCloseTo(10, 6);
  });

  it("solves a multi-period return", () => {
    const rate = irr([-100, 50, 50, 50]);
    expect(rate).not.toBeNull();
    expect(rate ?? 0).toBeCloseTo(23.375, 2);
  });

  it("has no answer when all cash flows are positive", () => {
    expect(irr([10, 20, 30])).toBeNull();
  });

  it("returns zero when the sum of flows is zero", () => {
    expect(irr([-1000, 500, 500])).toBeCloseTo(0, 6);
  });

  it("npv is zero at its own IRR", () => {
    const flows = [-100, 30, 40, 50, 20];
    const rate = irr(flows);
    expect(rate).not.toBeNull();
    expect(npv((rate ?? 0) / 100, flows)).toBeCloseTo(0, 4);
  });
});

describe("Thai transfer taxes", () => {
  it("charges 2% transfer fee on the appraised value", () => {
    const taxes = transferTaxes(baseDeal);
    expect(taxes.transferFee).toBeCloseTo(58_000, 6);
  });

  it("splits the transfer fee when the buyer pays half", () => {
    const taxes = transferTaxes({ ...baseDeal, buyerTransferSharePct: 50 });
    expect(taxes.transferFee).toBeCloseTo(29_000, 6);
  });

  it("uses specific business tax for a seller who held under 5 years", () => {
    const taxes = transferTaxes({ ...baseDeal, sellerHeldOver5Years: false });
    expect(taxes.sbtApplies).toBe(true);
    expect(taxes.stampDuty).toBe(0);
    expect(taxes.specificBusinessTax).toBeCloseTo(3_000_000 * 0.033, 6);
  });

  it("uses stamp duty for an individual who held over 5 years", () => {
    const taxes = transferTaxes({ ...baseDeal, sellerHeldOver5Years: true, sellerIsCompany: false });
    expect(taxes.sbtApplies).toBe(false);
    expect(taxes.specificBusinessTax).toBe(0);
    expect(taxes.stampDuty).toBeCloseTo(3_000_000 * 0.005, 6);
  });

  it("adds 1% withholding tax when the seller is a company", () => {
    const taxes = transferTaxes({ ...baseDeal, sellerIsCompany: true, sellerHeldOver5Years: true });
    expect(taxes.withholdingTax).toBeCloseTo(30_000, 6);
    expect(taxes.sbtApplies).toBe(true);
  });

  it("does not double count withholding tax when the buyer pays seller taxes", () => {
    const result = computeDeal({ ...baseDeal, sellerIsCompany: true, buyerPaysSellerTax: true });
    const sellerTax = result.closingCostItems.find((item) => item.key === "sellerTax");
    const withholding = result.closingCostItems.find((item) => item.key === "withholding");
    expect(sellerTax?.amount).toBeCloseTo(3_000_000 * 0.033, 6);
    expect(withholding?.amount).toBeCloseTo(30_000, 6);
  });
});

describe("deal model", () => {
  it("builds a coherent base case", () => {
    const result = computeDeal(baseDeal);
    expect(result.loan).toBeCloseTo(2_400_000, 6);
    expect(result.downPayment).toBeCloseTo(600_000, 6);
    expect(result.totalCash).toBeGreaterThan(result.downPayment);
    expect(result.monthly.debtService).toBeGreaterThan(0);
    expect(result.monthly.egi).toBeLessThanOrEqual(baseDeal.rentMonthly);
    expect(result.monthly.opex).toBeGreaterThan(0);
    expect(result.years).toHaveLength(10);
    expect(result.stress).toHaveLength(4);
    expect(result.metrics.dscr).not.toBeNull();
    expect(Number.isFinite(result.metrics.irrPct ?? 0)).toBe(true);
  });

  it("charges no debt service on an all-cash purchase", () => {
    const result = computeDeal({ ...baseDeal, downPaymentPct: 100 });
    expect(result.loan).toBe(0);
    expect(result.monthly.debtService).toBe(0);
    expect(result.metrics.dscr).toBeNull();
    expect(result.monthly.preTaxCF).toBeCloseTo(result.monthly.noi, 6);
  });

  it("counts vacancy as a loss of effective income", () => {
    const noVacancy = computeDeal({ ...baseDeal, vacancyPct: 0 });
    const heavyVacancy = computeDeal({ ...baseDeal, vacancyPct: 20 });
    expect(heavyVacancy.monthly.egi).toBeLessThan(noVacancy.monthly.egi);
  });

  it("never returns NaN for degenerate inputs", () => {
    const result = computeDeal(
      createDefaultDeal(DEFAULT_SETTINGS, {
        price: 0,
        appraisedValue: 0,
        rentMonthly: 0,
        sizeSqm: 0,
        camPerSqmMonthly: 0,
        downPaymentPct: 0,
        interestRatePct: 0,
        loanTermYears: 0,
        holdYears: 1,
      }),
    );
    expect(Number.isNaN(result.totalCash)).toBe(false);
    expect(Number.isNaN(result.metrics.monthlyAfterTaxCF)).toBe(false);
    expect(result.metrics.irrPct).toBeNull();
  });

  it("pays out the sale proceeds net of selling costs and debt", () => {
    const result = computeDeal({ ...baseDeal, appreciationPct: 0, sellingCostPct: 0 });
    expect(result.exit.netProceeds).toBeCloseTo(3_000_000 - result.exit.balance, 2);
  });

  it("is more profitable with cheaper debt", () => {
    const cheap = computeDeal({ ...baseDeal, interestRatePct: 4 });
    const expensive = computeDeal({ ...baseDeal, interestRatePct: 8 });
    expect(cheap.metrics.monthlyAfterTaxCF).toBeGreaterThan(expensive.metrics.monthlyAfterTaxCF);
    expect(cheap.metrics.dscr ?? 0).toBeGreaterThan(expensive.metrics.dscr ?? 0);
  });
});
