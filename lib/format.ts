import { MONTHS, MONTHS_SHORT } from "./constants";

const pad = (n: number | string) => String(n).padStart(2, "0");

/** Local calendar date as YYYY-MM-DD (never via toISOString, which shifts to UTC). */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const today = () => {
  const t = new Date();
  return new Date(t.getFullYear(), t.getMonth(), t.getDate());
};

export const parseLocal = (s: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
};

export const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

/** Accepts ISO dates, M/D/YYYY, Sheets serial numbers and other parseable strings. */
export function toYMD(v: unknown): string {
  if (v == null || v === "") return "";
  if (typeof v === "number") {
    const d = new Date(Math.round((v - 25569) * 864e5));
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  const s = String(v).trim();
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  if (m) return `${m[3]}-${pad(m[1])}-${pad(m[2])}`;
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : ymd(d);
}

/** Parses "₱1,234.50", "(500.00)", "200 CR" and plain numbers. */
export function toNumber(v: unknown): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  let s = String(v ?? "").trim();
  if (!s) return 0;
  const negative = /^\(.*\)$/.test(s) || /CR$/i.test(s) || s.startsWith("-");
  s = s.replace(/[₱,\s()+-]|PHP|CR/gi, "");
  const n = parseFloat(s) || 0;
  return negative ? -Math.abs(n) : n;
}

export function peso(n: number, decimals = false): string {
  const abs = Math.abs(n).toLocaleString("en-PH", {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  });
  return `${n < 0 ? "−" : ""}₱${abs}`;
}

export const monthKey = (d: Date) => ymd(d).slice(0, 7);
export const monthLabel = (key: string) => {
  const [y, m] = key.split("-");
  return `${MONTHS[+m - 1]} ${y}`;
};
export const shortDate = (s: string) => {
  const d = parseLocal(s);
  return d ? `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}` : s;
};

export const newId = (prefix: string) =>
  prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
