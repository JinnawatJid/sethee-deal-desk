const thbFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

const thb2Formatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatTHB(value: number, opts: { decimals?: boolean; sign?: boolean } = {}): string {
  if (!Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 100) / 100;
  const body = opts.decimals ? thb2Formatter.format(Math.abs(rounded)) : thbFormatter.format(Math.round(Math.abs(rounded)));
  const sign = rounded < 0 ? "−" : opts.sign && rounded > 0 ? "+" : "";
  return `${sign}฿${body}`;
}

export function formatNumber(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/** 1,250,000 → "1.25 ล้าน" */
export function compactTHB(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)} พันล้าน`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(2)} ล้าน`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)} พัน`;
  return `${sign}${Math.round(abs)}`;
}

export function formatPct(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)}%`;
}

export function formatMultiple(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return `${value.toFixed(2)}x`;
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "numeric" }).format(date);
}
