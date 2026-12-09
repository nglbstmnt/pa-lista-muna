import { MONTHS, MONTHS_SHORT } from "./constants";

const padTwoDigits = (value: number | string) => String(value).padStart(2, "0");

/** Local calendar date as YYYY-MM-DD (never via toISOString, which shifts to UTC). */
export const ymd = (date: Date) =>
  `${date.getFullYear()}-${padTwoDigits(date.getMonth() + 1)}-${padTwoDigits(date.getDate())}`;

export const today = () => {
  const currentDate = new Date();
  return new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate());
};

export const parseLocal = (dateText: string): Date | null => {
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateText || "");
  return dateParts ? new Date(+dateParts[1], +dateParts[2] - 1, +dateParts[3]) : null;
};

export const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

/** Accepts ISO dates, M/D/YYYY, Sheets serial numbers and other parseable strings. */
export function toYMD(value: unknown): string {
  if (value == null || value === "") return "";
  if (typeof value === "number") {
    const date = new Date(Math.round((value - 25569) * 864e5));
    return `${date.getUTCFullYear()}-${padTwoDigits(date.getUTCMonth() + 1)}-${padTwoDigits(date.getUTCDate())}`;
  }
  const dateText = String(value).trim();
  let dateParts = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(dateText);
  if (dateParts) return `${dateParts[1]}-${padTwoDigits(dateParts[2])}-${padTwoDigits(dateParts[3])}`;
  dateParts = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(dateText);
  if (dateParts) return `${dateParts[3]}-${padTwoDigits(dateParts[1])}-${padTwoDigits(dateParts[2])}`;
  const parsedDate = new Date(dateText);
  return isNaN(parsedDate.getTime()) ? dateText : ymd(parsedDate);
}

/** Parses "₱1,234.50", "(500.00)", "200 CR" and plain numbers. */
export function toNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  let amountText = String(value ?? "").trim();
  if (!amountText) return 0;
  const isNegative = /^\(.*\)$/.test(amountText) || /CR$/i.test(amountText) || amountText.startsWith("-");
  amountText = amountText.replace(/[₱,\s()+-]|PHP|CR/gi, "");
  const parsedAmount = parseFloat(amountText) || 0;
  return isNegative ? -Math.abs(parsedAmount) : parsedAmount;
}

export function peso(amount: number, decimals = false): string {
  const absoluteAmount = Math.abs(amount).toLocaleString("en-PH", {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  });
  return `${amount < 0 ? "−" : ""}₱${absoluteAmount}`;
}

export const monthKey = (date: Date) => ymd(date).slice(0, 7);
export const monthLabel = (monthKey: string) => {
  const [year, monthNumber] = monthKey.split("-");
  return `${MONTHS[+monthNumber - 1]} ${year}`;
};
export const shortDate = (dateText: string) => {
  const date = parseLocal(dateText);
  return date ? `${MONTHS_SHORT[date.getMonth()]} ${date.getDate()}` : dateText;
};

export const newId = (prefix: string) =>
  prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
