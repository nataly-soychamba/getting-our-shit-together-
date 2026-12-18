/** Helpers for YYYY-MM month keys. */

export const APP_TIME_ZONE = "America/Sao_Paulo";

export function isMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const idx = y * 12 + (m - 1) + n;
  const year = Math.floor(idx / 12);
  const mon = (idx % 12) + 1;
  return `${year}-${String(mon).padStart(2, "0")}`;
}

/** Number of months from a to b (b - a). */
export function monthDiff(a: string, b: string): number {
  const [ay, am] = a.split("-").map(Number);
  const [by, bm] = b.split("-").map(Number);
  return by * 12 + bm - (ay * 12 + am);
}

export function monthOf(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function todayIso(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function currentMonth(now: Date = new Date()): string {
  return monthOf(todayIso(now));
}

export function formatMonth(month: string, opts: { short?: boolean } = {}): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", {
    month: opts.short ? "short" : "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function monthRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let m = from; monthDiff(m, to) >= 0; m = addMonths(m, 1)) out.push(m);
  return out;
}
