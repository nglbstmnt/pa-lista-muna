// Free, offline SOA reader: turns the text of a credit card statement into transactions
// with rules (dates at the start of a line, an amount at the end). Runs in the browser;
// nothing is sent anywhere. Tuned for Philippine bank SOAs (BDO, BPI, Metrobank, etc.).
import type { SoaMeta, SoaResult, SoaTransaction, SoaTxType } from "./types";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MON = "(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEPT?|OCT|NOV|DEC)[A-Z]*\\.?";
const pad = (n: number) => String(n).padStart(2, "0");

interface PartialDate {
  y?: number;
  m: number;
  d: number;
}

/** Date tokens we recognise, anchored at the start of the remaining text. */
const DATE_PATTERNS: { re: RegExp; read: (m: RegExpMatchArray) => PartialDate | null }[] = [
  // 2026-10-15
  { re: /^(\d{4})-(\d{1,2})-(\d{1,2})\b/, read: (m) => ({ y: +m[1], m: +m[2], d: +m[3] }) },
  // 10/15/2026, 10/15/26, 10-15-26, 10/15
  {
    re: /^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?(?![\d.,])/,
    read: (m) => {
      let a = +m[1];
      let b = +m[2];
      if (a > 12 && b <= 12) [a, b] = [b, a]; // DD/MM fallback
      const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : undefined;
      return { y, m: a, d: b };
    },
  },
  // OCT 15, Oct 15 2026, October 15, 2026
  { re: new RegExp(`^${MON}\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?\\b`, "i"), read: (m) => monthDay(m[1], m[2], m[3]) },
  // 15 OCT, 15-Oct-26, 15 Oct 2026
  { re: new RegExp(`^(\\d{1,2})[\\s-]+${MON}(?:[\\s-]+(\\d{2,4}))?\\b`, "i"), read: (m) => monthDay(m[2], m[1], m[3]) },
];

function monthDay(mon: string, day: string, year?: string): PartialDate | null {
  const m = MONTHS.indexOf(mon.slice(0, 3).toUpperCase()) + 1;
  if (!m) return null;
  const y = year ? (year.length === 2 ? 2000 + +year : +year) : undefined;
  return { y, m, d: +day };
}

const validDate = (p: PartialDate | null) => !!p && p.m >= 1 && p.m <= 12 && p.d >= 1 && p.d <= 31;

/** Reads up to two leading dates (sale date, posting date). Returns the first and the rest of the line. */
function takeDates(line: string): { date: PartialDate; rest: string } | null {
  let rest = line.trim();
  let first: PartialDate | null = null;
  for (let i = 0; i < 2; i++) {
    let hit = false;
    for (const p of DATE_PATTERNS) {
      const m = rest.match(p.re);
      if (m) {
        const d = p.read(m);
        if (!validDate(d)) continue;
        if (!first) first = d;
        rest = rest.slice(m[0].length).trim();
        hit = true;
        break;
      }
    }
    if (!hit) break;
  }
  return first ? { date: first, rest } : null;
}

/** Amount at the end of a line: 1,234.56 · -1,234.56 · (1,234.56) · 1,234.56 CR · ₱1,234.56 · 1,234.56- */
const AMOUNT_AT_END = /(?:^|\s)(-|–)?\s*(?:PHP|P|₱)?\s*\(?(\d{1,3}(?:,\d{3})*|\d+)\.(\d{2})\)?\s*(-|CR|DR)?\s*$/i;

function takeAmount(text: string): { amount: number; credit: boolean; rest: string } | null {
  const m = text.match(AMOUNT_AT_END);
  if (!m || m.index === undefined) return null;
  const value = parseFloat(`${m[2].replace(/,/g, "")}.${m[3]}`);
  const credit = !!m[1] || /^\(/.test(m[0].trim().replace(/^(PHP|P|₱)\s*/i, "")) || m[4] === "-" || /^CR$/i.test(m[4] ?? "");
  return { amount: value, credit, rest: text.slice(0, m.index).trim() };
}

const SKIP =
  /\b(PREVIOUS|BEGINNING|ENDING|OUTSTANDING|STATEMENT)\s+BALANCE\b|\bBALANCE\s+(FROM|FORWARD)\b|\bSUB-?TOTAL\b|\bTOTAL\b|\bMINIMUM\b|\bCREDIT\s+LIMIT\b|\bAVAILABLE\b|\bPAST\s+DUE\b|\bDUE\s+DATE\b|\bSTATEMENT\s+DATE\b|\bCUT-?OFF\b|\bREWARDS?\b|\bPOINTS\b|\bPAGE\s+\d+\b/i;

const PAYMENT = /\bPAYMENT\b|\bTHANK\s+YOU\b|\bPAYMT\b|\bPYMT\b/i;
const CREDIT = /\bREVERSAL\b|\bREFUND\b|\bCREDIT\s+(ADJ|ADJUSTMENT|MEMO)\b|\bCASHBACK\b|\bREBATE\b|\bRETURN\b/i;
const INTEREST = /\bINTEREST\b|\bFINANCE\s+CHARGE\b/i;
const FEE = /\bFEE\b|\bLATE\s+(PAYMENT\s+)?CHARGE\b|\bPENALTY\b|\bSERVICE\s+CHARGE\b|\bDOC(UMENTARY)?\s+STAMP\b/i;

/** Merchant keyword → category. First match wins. */
const CATEGORY_RULES: [RegExp, string][] = [
  [/MERALCO|MAYNILAD|MANILA\s*WATER|PLDT|GLOBE|SMART\s*COMM|CONVERGE|SKY\s*CABLE|CIGNAL|DITO|BAYAD\s*CENTER|VECO|DAVAO\s*LIGHT/i, "Bills & Utilities"],
  [/NETFLIX|SPOTIFY|YOUTUBE|APPLE\.COM|ITUNES|GOOGLE\s*(PLAY|ONE|STORAGE|\*)|DISNEY|HBO|PRIME\s*VIDEO|VIU|OPENAI|CHATGPT|ANTHROPIC|CLAUDE|ADOBE|MICROSOFT|CANVA|NOTION|DROPBOX|ICLOUD/i, "Subscriptions"],
  [/JOLLIBEE|MCDO|MCDONALD|KFC|CHOWKING|GREENWICH|MANG\s*INASAL|SHAKEY|PIZZA|STARBUCKS|COFFEE|CAFE|TEA|BURGER|RESTAURANT|RESTO|GRILL|KITCHEN|BAKE|DONUT|FOODPANDA|GRAB\s*FOOD|GRABFOOD|SAMGYUP|RAMEN|SUSHI|BBQ|DINING/i, "Food & Dining"],
  [/SUPERMARKET|PUREGOLD|SAVEMORE|S\s*&\s*R|SNR|LANDERS|WALTER\s*MART|ROBINSONS\s*(SUPER|EASY)|RUSTANS|MERRYMART|ALFAMART|7-?ELEVEN|MINISTOP|LAWSON|FAMILYMART|GROCERY|MARKET/i, "Groceries"],
  [/GRAB|ANGKAS|JOYRIDE|MOVEIT|UBER|PETRON|SHELL|CALTEX|SEAOIL|PHOENIX|CLEANFUEL|UNIOIL|AUTOSWEEP|EASYTRIP|RFID|PARKING|LRT|MRT|BEEP|TOLL|LTO/i, "Transport"],
  [/MERCURY\s*DRUG|WATSONS|SOUTH\s*STAR|ROSE\s*PHARMACY|GENERIKA|PHARMA|DRUG|HOSPITAL|MEDICAL|CLINIC|DENTAL|LABORATORY|DIAGNOSTIC|HI-?PRECISION|OPTICAL/i, "Health"],
  [/CEBU\s*PAC|PHILIPPINE\s*AIR|\bPAL\b|AIRASIA|AIRLINE|AGODA|BOOKING\.COM|AIRBNB|KLOOK|TRAVELOKA|EXPEDIA|HOTEL|RESORT|INN\b/i, "Travel"],
  [/CINEMA|SM\s*CINEMA|AYALA\s*CINEMA|STEAM|PLAYSTATION|NINTENDO|XBOX|TIMEZONE|KTV|CONCERT|TICKET/i, "Entertainment"],
  [/SCHOOL|UNIVERSITY|COLLEGE|ACADEMY|TUITION|UDEMY|COURSERA|BOOKSTORE|NATIONAL\s*BOOK|FULLY\s*BOOKED/i, "Education"],
  [/SHOPEE|LAZADA|ZALORA|AMAZON|TEMU|SHEIN|UNIQLO|H&M|ZARA|SM\s*STORE|ROBINSONS\s*DEPT|LANDMARK|ACE\s*HARDWARE|WILCON|IKEA|DATABLITZ|ABENSON|ANSON|POWER\s*MAC|BEYOND\s*THE\s*BOX|MALL|STORE|SHOP/i, "Shopping"],
];

export function categorize(description: string, type: SoaTxType): string {
  if (type === "payment") return "Payments";
  if (type === "fee" || type === "interest") return "Fees & Interest";
  for (const [re, cat] of CATEGORY_RULES) if (re.test(description)) return cat;
  return "Others";
}

/** Tidies a raw merchant string: drops reference numbers, foreign amounts and extra spaces. */
function cleanDescription(s: string): string {
  return s
    .replace(/\b(USD|EUR|SGD|JPY|HKD|GBP|AUD|KRW|THB|CNY|MYR)\s*\d[\d,]*(\.\d+)?\b/gi, "")
    .replace(/\b\d[\d,]*\.\d{2}\b/g, "") // stray amounts (e.g. original currency) left in the middle
    .replace(/\b[A-Z]*\d{6,}[A-Z\d]*\b/gi, "") // long reference / card numbers
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s\-*#:|]+|[\s\-*#:|]+$/g, "")
    .trim()
    .slice(0, 120);
}

function txType(desc: string, credit: boolean): SoaTxType {
  const reversed = CREDIT.test(desc);
  // Fees and interest first, so "LATE PAYMENT FEE" isn't read as a payment.
  if (!reversed && !credit && INTEREST.test(desc)) return "interest";
  if (!reversed && !credit && FEE.test(desc)) return "fee";
  if (PAYMENT.test(desc) && !FEE.test(desc)) return "payment";
  if (reversed || credit) return "credit";
  return "charge";
}

/* ---------------- statement details ---------------- */

const BANKS: [RegExp, string][] = [
  [/\bBDO\b|BANCO\s+DE\s+ORO/i, "BDO"],
  [/\bBPI\b|BANK\s+OF\s+THE\s+PHILIPPINE\s+ISLANDS/i, "BPI"],
  [/METROBANK|METROPOLITAN\s+BANK/i, "Metrobank"],
  [/SECURITY\s*BANK/i, "Security Bank"],
  [/\bRCBC\b|RIZAL\s+COMMERCIAL/i, "RCBC"],
  [/UNION\s*BANK/i, "UnionBank"],
  [/EAST\s*WEST/i, "EastWest"],
  [/\bHSBC\b/i, "HSBC"],
  [/\bCITI(BANK)?\b/i, "Citi"],
  [/\bPNB\b|PHILIPPINE\s+NATIONAL\s+BANK/i, "PNB"],
  [/CHINA\s*BANK/i, "Chinabank"],
  [/\bAUB\b|ASIA\s+UNITED\s+BANK/i, "AUB"],
  [/MAYBANK/i, "Maybank"],
  [/LANDBANK|LAND\s+BANK/i, "Landbank"],
  [/\bBANK\s*OF\s*COMMERCE\b|\bBANKCOM\b/i, "Bank of Commerce"],
  [/\bGCASH\b|\bGCREDIT\b/i, "GCash"],
];

function findDateAfter(text: string, label: RegExp): PartialDate | null {
  const m = text.match(new RegExp(`(?:${label.source})[^\\n\\dA-Z]*[:\\-]?\\s*([^\\n]{0,40})`, "i"));
  if (!m) return null;
  const hit = takeDates(m[m.length - 1]);
  return hit ? hit.date : null;
}

function findAmountAfter(text: string, label: RegExp): number | null {
  const m = text.match(new RegExp(`(?:${label.source})[^\\n\\d]{0,30}?(-?\\(?\\d{1,3}(?:,\\d{3})*\\.\\d{2}\\)?)`, "i"));
  if (!m) return null;
  return parseFloat(m[m.length - 1].replace(/[(),]/g, ""));
}

const iso = (p: PartialDate | null, fallbackYear: number) => (p ? `${p.y ?? fallbackYear}-${pad(p.m)}-${pad(p.d)}` : null);

function readMeta(text: string): { meta: SoaMeta; stmt: PartialDate | null } {
  const stmt = findDateAfter(text, /STATEMENT\s+DATE|CUT-?\s?OFF\s+DATE|STATEMENT\s+PERIOD\s+ENDING|BILLING\s+DATE/);
  const due = findDateAfter(text, /(PAYMENT\s+)?DUE\s+DATE|PAY\s+ON\s+OR\s+BEFORE/);
  const year = stmt?.y ?? due?.y ?? new Date().getFullYear();
  // Masked card numbers first (last group = last 4 digits), then "ending in 1234".
  const card =
    text.match(/(?:X{4}|\*{4}|#{4})[\s-]?(?:X{4}|\*{4}|#{4})[\s-]?(?:X{4}|\*{4}|#{4})[\s-]?(\d{4})\b/i) ||
    text.match(/\b\d{4}[\s-]?(?:X{4}|\*{4})[\s-]?(?:X{4}|\*{4})[\s-]?(\d{4})\b/i) ||
    text.match(/ENDING\s+(?:IN|WITH)\s*:?\s*(?:X+|\*+)?\s*(\d{4})\b/i);
  const bank = BANKS.find(([re]) => re.test(text))?.[1] ?? null;
  return {
    stmt: stmt ? { ...stmt, y: stmt.y ?? year } : null,
    meta: {
      bank,
      cardName: null,
      last4: card ? card[1] : null,
      statementDate: iso(stmt, year),
      dueDate: iso(due, due && stmt && due.m < stmt.m ? year + 1 : year),
      totalDue: findAmountAfter(text, /TOTAL\s+(AMOUNT\s+)?DUE|STATEMENT\s+BALANCE|NEW\s+BALANCE|OUTSTANDING\s+BALANCE/),
      minimumDue: findAmountAfter(text, /MINIMUM\s+(AMOUNT\s+)?DUE|MINIMUM\s+PAYMENT/),
      creditLimit: findAmountAfter(text, /CREDIT\s+LIMIT/),
    },
  };
}

/* ---------------- main ---------------- */

/** Splits CSV rows into cells (handles quoted cells with commas) and joins them as a text line. */
export function csvToText(csv: string): string {
  return csv
    .split(/\r?\n/)
    .map((line) => {
      const cells: string[] = [];
      let cur = "";
      let quoted = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (quoted && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else quoted = !quoted;
        } else if (ch === "," && !quoted) {
          cells.push(cur.trim());
          cur = "";
        } else cur += ch;
      }
      cells.push(cur.trim());
      return cells.filter(Boolean).join("   ");
    })
    .join("\n");
}

export function parseSoa(text: string): SoaResult {
  const { meta, stmt } = readMeta(text);
  const stmtYear = stmt?.y ?? new Date().getFullYear();
  const stmtMonth = stmt?.m ?? 12;
  const seen = new Set<string>();
  const transactions: SoaTransaction[] = [];

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (line.length < 8) continue;
    const dated = takeDates(line);
    if (!dated) continue;
    const amt = takeAmount(dated.rest);
    if (!amt || amt.amount === 0) continue;
    const description = cleanDescription(amt.rest);
    if (!description || description.length < 2 || SKIP.test(description)) continue;

    const { m, d } = dated.date;
    // No year printed: same year as the statement, or the year before for months after the statement month.
    const y = dated.date.y ?? (m > stmtMonth ? stmtYear - 1 : stmtYear);
    const type = txType(description, amt.credit);
    const negative = type === "payment" || type === "credit";
    const t: SoaTransaction = {
      date: `${y}-${pad(m)}-${pad(d)}`,
      description,
      amount: Math.round((negative ? -amt.amount : amt.amount) * 100) / 100,
      type,
      category: categorize(description, type),
    };
    // Same line printed twice (page headers repeating, etc.)
    const key = `${t.date}|${t.description}|${t.amount}`;
    if (seen.has(key)) continue;
    seen.add(key);
    transactions.push(t);
  }

  return { meta, transactions };
}

/* ---------------- screenshots (OCR text from bank / e-wallet apps) ---------------- */

const DATE_ANYWHERE = new RegExp(
  [
    "\\b\\d{4}-\\d{1,2}-\\d{1,2}\\b",
    "\\b\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?\\b",
    `\\b${MON}\\s+\\d{1,2}(?:,?\\s+\\d{4})?\\b`,
    `\\b\\d{1,2}[\\s-]+${MON}(?:[\\s-]+\\d{2,4})?\\b`,
  ].join("|"),
  "i",
);
const RELATIVE_DAY = /\b(TODAY|YESTERDAY|NGAYON|KAHAPON)\b/i;
/** An amount anywhere in a line: ₱1,234.56 · PHP 1,234.56 · -1,234.56 · +500.00 · 1,234.56 CR */
const AMOUNT_ANYWHERE = /([+\-–−])?\s*(?:PHP|P|₱)?\s*(\d{1,3}(?:[,\s]\d{3})*|\d+)[.,](\d{2})(?!\d)\s*(CR|DR)?/gi;
const TIME_ONLY = /\b\d{1,2}:\d{2}(?::\d{2})?\s*(AM|PM)?\b/gi;
const SCREEN_SKIP =
  /\bBALANCE\b|\bAVAILABLE\b|\bTOTAL\b|\bCREDIT\s+LIMIT\b|\bMINIMUM\b|\bDUE\s+DATE\b|\bSTATEMENT\b|\bTRANSACTIONS?\b$|\bHISTORY\b|\bSEE\s+ALL\b|\bFILTER\b|\bSEARCH\b|\bPENDING\b$/i;

function readDateToken(token: string, today: Date): PartialDate | null {
  const rel = token.match(RELATIVE_DAY);
  if (rel) {
    const d = new Date(today);
    if (/YESTERDAY|KAHAPON/i.test(rel[1])) d.setDate(d.getDate() - 1);
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
  }
  const hit = takeDates(token);
  return hit ? hit.date : null;
}

interface ScreenLine {
  date: PartialDate | null;
  amount: { value: number; sign: "+" | "-" | ""; cr: boolean } | null;
  text: string;
}

function readScreenLine(raw: string, today: Date): ScreenLine {
  let line = raw.replace(/\s+/g, " ").replace(TIME_ONLY, " ").trim();
  let date: PartialDate | null = null;
  const rel = line.match(RELATIVE_DAY);
  const dm = rel ?? line.match(DATE_ANYWHERE);
  if (dm) {
    date = readDateToken(dm[0], today);
    if (date) line = line.replace(dm[0], " ");
  }
  // Use the right-most amount on the line (apps put the amount on the right).
  let amount: ScreenLine["amount"] = null;
  let last: RegExpExecArray | null = null;
  let m: RegExpExecArray | null;
  AMOUNT_ANYWHERE.lastIndex = 0;
  while ((m = AMOUNT_ANYWHERE.exec(line))) last = m;
  if (last) {
    const sign = last[1] === "+" ? "+" : last[1] ? "-" : "";
    amount = { value: parseFloat(`${last[2].replace(/[,\s]/g, "")}.${last[3]}`), sign, cr: /^CR$/i.test(last[4] ?? "") };
    line = line.slice(0, last.index) + " " + line.slice(last.index + last[0].length);
  }
  const text = cleanDescription(line.replace(/[|•·»>]+/g, " "));
  return { date, amount, text: /[A-Za-z]{2,}/.test(text) ? text : "" };
}

/**
 * Reads transactions from OCR text of app screenshots, where a merchant, its amount and its
 * date can sit on one line or across two or three lines, and a date can be a header above a
 * group of transactions ("Dec 10", "Today"). The user reviews everything afterwards.
 */
export function parseScreenshotText(text: string, today: Date = new Date()): SoaTransaction[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => readScreenLine(l, today))
    .filter((l) => l.date || l.amount || l.text);

  // Do dates come before their transactions (headers) or after them (subtitle under merchant)?
  const firstDate = lines.findIndex((l) => l.date && !l.amount);
  const firstAmount = lines.findIndex((l) => l.amount);
  const datesFirst = firstDate !== -1 && (firstAmount === -1 || firstDate <= firstAmount);
  // Only treat "+" as money in if the list also uses "-" (bank-app style), else signs are ambiguous.
  const usesBothSigns = lines.some((l) => l.amount?.sign === "+") && lines.some((l) => l.amount?.sign === "-");

  const out: SoaTransaction[] = [];
  let currentDate: PartialDate | null = null;
  let lastText = "";
  let pending: { desc: string; amount: NonNullable<ScreenLine["amount"]>; date: PartialDate | null } | null = null;

  const emit = (p: NonNullable<typeof pending>, date: PartialDate | null) => {
    const d = date ?? currentDate;
    if (!d || !p.desc || SCREEN_SKIP.test(p.desc) || p.amount.value === 0) return;
    let y = d.y ?? today.getFullYear();
    const candidate = new Date(y, d.m - 1, d.d);
    if (!d.y && candidate > today) y -= 1; // "Dec 28" seen in January = last year
    const credit = p.amount.cr || (usesBothSigns && p.amount.sign === "+");
    const type = txType(p.desc, credit);
    const negative = type === "payment" || type === "credit";
    out.push({
      date: `${y}-${pad(d.m)}-${pad(d.d)}`,
      description: p.desc,
      amount: Math.round((negative ? -p.amount.value : p.amount.value) * 100) / 100,
      type,
      category: categorize(p.desc, type),
    });
  };

  for (const l of lines) {
    const pureDate = l.date && !l.amount && !l.text;
    if (pending && !datesFirst && pureDate) {
      emit(pending, l.date);
      pending = null;
      continue;
    }
    if (pending) {
      emit(pending, pending.date);
      pending = null;
    }
    if (l.date && (datesFirst || !l.amount)) currentDate = l.date;
    if (l.amount) {
      const desc = l.text || lastText;
      pending = { desc, amount: l.amount, date: l.amount && l.date ? l.date : null };
      lastText = "";
      if (datesFirst || l.date) {
        emit(pending, pending.date);
        pending = null;
      }
    } else if (l.text) {
      lastText = l.text;
    }
  }
  if (pending) emit(pending, pending.date);

  // Overlapping screenshots repeat lines; keep one of each.
  const seen = new Set<string>();
  return out.filter((t) => {
    const k = `${t.date}|${t.description}|${t.amount}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
