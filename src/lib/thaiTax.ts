/** Thai personal income tax brackets (Revenue Code, since 2017). */
export const TAX_BRACKETS: ReadonlyArray<{ upTo: number; rate: number }> = [
  { upTo: 150_000, rate: 0 },
  { upTo: 300_000, rate: 0.05 },
  { upTo: 500_000, rate: 0.1 },
  { upTo: 750_000, rate: 0.15 },
  { upTo: 1_000_000, rate: 0.2 },
  { upTo: 2_000_000, rate: 0.25 },
  { upTo: 5_000_000, rate: 0.3 },
  { upTo: Number.POSITIVE_INFINITY, rate: 0.35 },
];

/** Progressive tax on annual net income (THB). */
export function progressiveTax(income: number): number {
  if (!Number.isFinite(income) || income <= 0) return 0;
  let tax = 0;
  let lower = 0;
  for (const bracket of TAX_BRACKETS) {
    if (income <= lower) break;
    const slice = Math.min(income, bracket.upTo) - lower;
    tax += slice * bracket.rate;
    lower = bracket.upTo;
  }
  return Math.max(0, tax);
}

/**
 * Tax on rental profit when it is added on top of other income.
 * Returns the incremental tax attributable to the rental, which is the
 * number an investor should use in a cash-flow model.
 */
export function incrementalTax(income: number, otherIncome: number): number {
  const base = Math.max(0, otherIncome);
  return Math.max(0, progressiveTax(base + Math.max(0, income)) - progressiveTax(base));
}
