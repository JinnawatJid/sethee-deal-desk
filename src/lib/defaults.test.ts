import { describe, expect, it } from "vitest";
import { createSampleDeals, DEFAULT_SETTINGS } from "./defaults";
import { computeDeal } from "./finance";

describe("sample deals", () => {
  const samples = createSampleDeals(DEFAULT_SETTINGS);

  it("creates two distinct demo deals", () => {
    expect(samples).toHaveLength(2);
    expect(new Set(samples.map((deal) => deal.id)).size).toBe(2);
    expect(samples.every((deal) => deal.isSample)).toBe(true);
  });

  it("produces finite metrics for every sample", () => {
    for (const deal of samples) {
      const result = computeDeal(deal);
      expect(Number.isFinite(result.metrics.monthlyAfterTaxCF)).toBe(true);
      expect(Number.isFinite(result.metrics.cashOnCashPct)).toBe(true);
      expect(result.totalCash).toBeGreaterThan(0);
    }
  });

  it("includes at least one deal that clears the checklist", () => {
    const grades = samples.map((deal) => computeDeal(deal).verdict.grade);
    expect(grades).toContain("strong");
  });
});
