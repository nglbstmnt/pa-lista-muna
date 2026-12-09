// Free, offline SOA reader: turns the text of a credit card statement into transactions
// with rules (dates at the start of a line, an amount at the end). Runs in the browser;
// nothing is sent anywhere. Tuned for Philippine bank SOAs (BDO, BPI, Metrobank, etc.).
import type { SoaMeta, SoaResult, SoaTransaction, SoaTxType } from "./types";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTH_PATTERN = "(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEPT?|OCT|NOV|DEC)[A-Z]*\\.?";
const padTwoDigits = (value: number) => String(value).padStart(2, "0");

interface PartialDate {
  year?: number;
  month: number;
  day: number;
}

/** Date tokens we recognise, anchored at the start of the remaining text. */
const DATE_PATTERNS: { re: RegExp; read: (dateMatch: RegExpMatchArray) => PartialDate | null }[] = [
  // 2026-10-15
  { re: /^(\d{4})-(\d{1,2})-(\d{1,2})\b/, read: (dateMatch) => ({ year: +dateMatch[1], month: +dateMatch[2], day: +dateMatch[3] }) },
  // 10/15/2026, 10/15/26, 10-15-26, 10/15
  {
    re: /^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?(?![\d.,])/,
    read: (dateMatch) => {
      let firstDatePart = +dateMatch[1];
      let secondDatePart = +dateMatch[2];
      if (firstDatePart > 12 && secondDatePart <= 12) [firstDatePart, secondDatePart] = [secondDatePart, firstDatePart]; // DD/MM fallback
      const year = dateMatch[3]
        ? dateMatch[3].length === 2
          ? 2000 + +dateMatch[3]
          : +dateMatch[3]
        : undefined;
      return { year, month: firstDatePart, day: secondDatePart };
    },
  },
  // OCT 15, Oct 15 2026, October 15, 2026
  {
    re: new RegExp(`^${MONTH_PATTERN}\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?\\b`, "i"),
    read: (dateMatch) => monthDay(dateMatch[1], dateMatch[2], dateMatch[3]),
  },
  // 15 OCT, 15-Oct-26, 15 Oct 2026
  {
    re: new RegExp(`^(\\d{1,2})[\\s-]+${MONTH_PATTERN}(?:[\\s-]+(\\d{2,4}))?\\b`, "i"),
    read: (dateMatch) => monthDay(dateMatch[2], dateMatch[1], dateMatch[3]),
  },
];

function monthDay(monthName: string, dayText: string, yearText?: string): PartialDate | null {
  const monthNumber = MONTHS.indexOf(monthName.slice(0, 3).toUpperCase()) + 1;
  if (!monthNumber) return null;
  const year = yearText ? (yearText.length === 2 ? 2000 + +yearText : +yearText) : undefined;
  return { year, month: monthNumber, day: +dayText };
}

const isValidDate = (partialDate: PartialDate | null) =>
  !!partialDate &&
  partialDate.month >= 1 &&
  partialDate.month <= 12 &&
  partialDate.day >= 1 &&
  partialDate.day <= 31;

/** Reads up to two leading dates (sale date, posting date). Returns the first and the rest of the line. */
function takeDates(lineText: string): { date: PartialDate; rest: string } | null {
  let remainingText = lineText.trim();
  let firstDate: PartialDate | null = null;
  for (let dateAttempt = 0; dateAttempt < 2; dateAttempt++) {
    let foundDate = false;
    for (const datePattern of DATE_PATTERNS) {
      const dateMatch = remainingText.match(datePattern.re);
      if (dateMatch) {
        const parsedDate = datePattern.read(dateMatch);
        if (!isValidDate(parsedDate)) continue;
        if (!firstDate) firstDate = parsedDate;
        remainingText = remainingText.slice(dateMatch[0].length).trim();
        foundDate = true;
        break;
      }
    }
    if (!foundDate) break;
  }
  return firstDate ? { date: firstDate, rest: remainingText } : null;
}

/** Amount at the end of a line: 1,234.56 · -1,234.56 · (1,234.56) · 1,234.56 CR · ₱1,234.56 · 1,234.56- */
const AMOUNT_AT_END = /(?:^|\s)(-|–)?\s*(?:PHP|P|₱)?\s*\(?(\d{1,3}(?:,\d{3})*|\d+)\.(\d{2})\)?\s*(-|CR|DR)?\s*$/i;

function takeAmount(text: string): { amount: number; credit: boolean; rest: string } | null {
  const amountMatch = text.match(AMOUNT_AT_END);
  if (!amountMatch || amountMatch.index === undefined) return null;
  const amount = parseFloat(`${amountMatch[2].replace(/,/g, "")}.${amountMatch[3]}`);
  const isCredit =
    !!amountMatch[1] ||
    /^\(/.test(amountMatch[0].trim().replace(/^(PHP|P|₱)\s*/i, "")) ||
    amountMatch[4] === "-" ||
    /^CR$/i.test(amountMatch[4] ?? "");
  return { amount, credit: isCredit, rest: text.slice(0, amountMatch.index).trim() };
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
  for (const [pattern, category] of CATEGORY_RULES) if (pattern.test(description)) return category;
  return "Others";
}

/** Tidies a raw merchant string: drops reference numbers, foreign amounts and extra spaces. */
function cleanDescription(description: string): string {
  return description
    .replace(/\b(USD|EUR|SGD|JPY|HKD|GBP|AUD|KRW|THB|CNY|MYR)\s*\d[\d,]*(\.\d+)?\b/gi, "")
    .replace(/\b\d[\d,]*\.\d{2}\b/g, "") // stray amounts (e.g. original currency) left in the middle
    .replace(/\b[A-Z]*\d{6,}[A-Z\d]*\b/gi, "") // long reference / card numbers
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s\-*#:|]+|[\s\-*#:|]+$/g, "")
    .trim()
    .slice(0, 120);
}

function txType(description: string, credit: boolean): SoaTxType {
  const isReversed = CREDIT.test(description);
  // Fees and interest first, so "LATE PAYMENT FEE" isn't read as a payment.
  if (!isReversed && !credit && INTEREST.test(description)) return "interest";
  if (!isReversed && !credit && FEE.test(description)) return "fee";
  if (PAYMENT.test(description) && !FEE.test(description)) return "payment";
  if (isReversed || credit) return "credit";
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
  const dateMatch = text.match(new RegExp(`(?:${label.source})[^\\n\\dA-Z]*[:\\-]?\\s*([^\\n]{0,40})`, "i"));
  if (!dateMatch) return null;
  const parsedDate = takeDates(dateMatch[dateMatch.length - 1]);
  return parsedDate ? parsedDate.date : null;
}

function findAmountAfter(text: string, label: RegExp): number | null {
  const amountMatch = text.match(
    new RegExp(`(?:${label.source})[^\\n\\d]{0,30}?(-?\\(?\\d{1,3}(?:,\\d{3})*\\.\\d{2}\\)?)`, "i"),
  );
  if (!amountMatch) return null;
  return parseFloat(amountMatch[amountMatch.length - 1].replace(/[(),]/g, ""));
}

const toIsoDate = (partialDate: PartialDate | null, fallbackYear: number) =>
  partialDate
    ? `${partialDate.year ?? fallbackYear}-${padTwoDigits(partialDate.month)}-${padTwoDigits(partialDate.day)}`
    : null;

function readMeta(text: string): { meta: SoaMeta; statementDate: PartialDate | null } {
  const statementDate = findDateAfter(
    text,
    /STATEMENT\s+DATE|CUT-?\s?OFF\s+DATE|STATEMENT\s+PERIOD\s+ENDING|BILLING\s+DATE/,
  );
  const dueDate = findDateAfter(text, /(PAYMENT\s+)?DUE\s+DATE|PAY\s+ON\s+OR\s+BEFORE/);
  const statementYear = statementDate?.year ?? dueDate?.year ?? new Date().getFullYear();
  // Masked card numbers first (last group = last 4 digits), then "ending in 1234".
  const cardNumberMatch =
    text.match(/(?:X{4}|\*{4}|#{4})[\s-]?(?:X{4}|\*{4}|#{4})[\s-]?(?:X{4}|\*{4}|#{4})[\s-]?(\d{4})\b/i) ||
    text.match(/\b\d{4}[\s-]?(?:X{4}|\*{4})[\s-]?(?:X{4}|\*{4})[\s-]?(\d{4})\b/i) ||
    text.match(/ENDING\s+(?:IN|WITH)\s*:?\s*(?:X+|\*+)?\s*(\d{4})\b/i);
  const bank = BANKS.find(([bankPattern]) => bankPattern.test(text))?.[1] ?? null;
  return {
    statementDate: statementDate ? { ...statementDate, year: statementDate.year ?? statementYear } : null,
    meta: {
      bank,
      cardName: null,
      last4: cardNumberMatch ? cardNumberMatch[1] : null,
      statementDate: toIsoDate(statementDate, statementYear),
      dueDate: toIsoDate(
        dueDate,
        dueDate && statementDate && dueDate.month < statementDate.month ? statementYear + 1 : statementYear,
      ),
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
    .map((sourceLine) => {
      const cells: string[] = [];
      let currentCell = "";
      let isQuoted = false;
      for (let characterIndex = 0; characterIndex < sourceLine.length; characterIndex++) {
        const character = sourceLine[characterIndex];
        if (character === '"') {
          if (isQuoted && sourceLine[characterIndex + 1] === '"') {
            currentCell += '"';
            characterIndex++;
          } else isQuoted = !isQuoted;
        } else if (character === "," && !isQuoted) {
          cells.push(currentCell.trim());
          currentCell = "";
        } else currentCell += character;
      }
      cells.push(currentCell.trim());
      return cells.filter(Boolean).join("   ");
    })
    .join("\n");
}

export function parseSoa(text: string): SoaResult {
  const { meta, statementDate } = readMeta(text);
  const statementYear = statementDate?.year ?? new Date().getFullYear();
  const statementMonth = statementDate?.month ?? 12;
  const seenTransactions = new Set<string>();
  const transactions: SoaTransaction[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const lineText = rawLine.replace(/\s+/g, " ").trim();
    if (lineText.length < 8) continue;
    const datedLine = takeDates(lineText);
    if (!datedLine) continue;
    const parsedAmount = takeAmount(datedLine.rest);
    if (!parsedAmount || parsedAmount.amount === 0) continue;
    const description = cleanDescription(parsedAmount.rest);
    if (!description || description.length < 2 || SKIP.test(description)) continue;

    const { month, day } = datedLine.date;
    // No year printed: same year as the statement, or the year before for months after the statement month.
    const year = datedLine.date.year ?? (month > statementMonth ? statementYear - 1 : statementYear);
    const type = txType(description, parsedAmount.credit);
    const negative = type === "payment" || type === "credit";
    const transaction: SoaTransaction = {
      date: `${year}-${padTwoDigits(month)}-${padTwoDigits(day)}`,
      description,
      amount: Math.round((negative ? -parsedAmount.amount : parsedAmount.amount) * 100) / 100,
      type,
      category: categorize(description, type),
    };
    // Same line printed twice (page headers repeating, etc.)
    const transactionKey = `${transaction.date}|${transaction.description}|${transaction.amount}`;
    if (seenTransactions.has(transactionKey)) continue;
    seenTransactions.add(transactionKey);
    transactions.push(transaction);
  }

  return { meta, transactions };
}

/* ---------------- screenshots (OCR text from bank / e-wallet apps) ---------------- */

const DATE_ANYWHERE = new RegExp(
  [
    "\\b\\d{4}-\\d{1,2}-\\d{1,2}\\b",
    "\\b\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?\\b",
    `\\b${MONTH_PATTERN}\\s+\\d{1,2}(?:,?\\s+\\d{4})?\\b`,
    `\\b\\d{1,2}[\\s-]+${MONTH_PATTERN}(?:[\\s-]+\\d{2,4})?\\b`,
  ].join("|"),
  "i",
);
const RELATIVE_DAY = /\b(TODAY|YESTERDAY|NGAYON|KAHAPON)\b/i;
/** An amount anywhere in a line: ₱1,234.56 · PHP 1,234.56 · -1,234.56 · +500.00 · 1,234.56 CR */
const AMOUNT_ANYWHERE = /([+\-–−])?\s*(?:PHP|P|₱)?\s*(\d{1,3}(?:[,\s]\d{3})*|\d+)[.,](\d{2})(?!\d)\s*(CR|DR)?/gi;
const TIME_ONLY = /\b\d{1,2}:\d{2}(?::\d{2})?\s*(AM|PM)?\b/gi;
const SCREEN_SKIP =
  /\bBALANCE\b|\bAVAILABLE\b|\bTOTAL\b|\bCREDIT\s+LIMIT\b|\bMINIMUM\b|\bDUE\s+DATE\b|\bSTATEMENT\b|\bTRANSACTIONS?\b$|\bHISTORY\b|\bSEE\s+ALL\b|\bFILTER\b|\bSEARCH\b|\bPENDING\b$/i;

function readDateToken(token: string, referenceDate: Date): PartialDate | null {
  const relativeDateMatch = token.match(RELATIVE_DAY);
  if (relativeDateMatch) {
    const relativeDate = new Date(referenceDate);
    if (/YESTERDAY|KAHAPON/i.test(relativeDateMatch[1])) relativeDate.setDate(relativeDate.getDate() - 1);
    return {
      year: relativeDate.getFullYear(),
      month: relativeDate.getMonth() + 1,
      day: relativeDate.getDate(),
    };
  }
  const parsedDate = takeDates(token);
  return parsedDate ? parsedDate.date : null;
}

interface ScreenLine {
  date: PartialDate | null;
  amount: { value: number; sign: "+" | "-" | ""; cr: boolean } | null;
  text: string;
}

function readScreenLine(rawLine: string, referenceDate: Date): ScreenLine {
  let lineText = rawLine.replace(/\s+/g, " ").replace(TIME_ONLY, " ").trim();
  let date: PartialDate | null = null;
  const relativeDateMatch = lineText.match(RELATIVE_DAY);
  const dateMatch = relativeDateMatch ?? lineText.match(DATE_ANYWHERE);
  if (dateMatch) {
    date = readDateToken(dateMatch[0], referenceDate);
    if (date) lineText = lineText.replace(dateMatch[0], " ");
  }
  // Use the right-most amount on the line (apps put the amount on the right).
  let amount: ScreenLine["amount"] = null;
  let lastAmountMatch: RegExpExecArray | null = null;
  let amountMatch: RegExpExecArray | null;
  AMOUNT_ANYWHERE.lastIndex = 0;
  while ((amountMatch = AMOUNT_ANYWHERE.exec(lineText))) lastAmountMatch = amountMatch;
  if (lastAmountMatch) {
    const sign = lastAmountMatch[1] === "+" ? "+" : lastAmountMatch[1] ? "-" : "";
    amount = {
      value: parseFloat(`${lastAmountMatch[2].replace(/[,\s]/g, "")}.${lastAmountMatch[3]}`),
      sign,
      cr: /^CR$/i.test(lastAmountMatch[4] ?? ""),
    };
    lineText =
      lineText.slice(0, lastAmountMatch.index) + " " + lineText.slice(lastAmountMatch.index + lastAmountMatch[0].length);
  }
  const description = cleanDescription(lineText.replace(/[|•·»>]+/g, " "));
  return { date, amount, text: /[A-Za-z]{2,}/.test(description) ? description : "" };
}

/**
 * Reads transactions from OCR text of app screenshots, where a merchant, its amount and its
 * date can sit on one line or across two or three lines, and a date can be a header above a
 * group of transactions ("Dec 10", "Today"). The user reviews everything afterwards.
 */
export function parseScreenshotText(text: string, referenceDate: Date = new Date()): SoaTransaction[] {
  const lines = text
    .split(/\r?\n/)
    .map((lineText) => readScreenLine(lineText, referenceDate))
    .filter((screenLine) => screenLine.date || screenLine.amount || screenLine.text);

  // Do dates come before their transactions (headers) or after them (subtitle under merchant)?
  const firstDateLineIndex = lines.findIndex((screenLine) => screenLine.date && !screenLine.amount);
  const firstAmountLineIndex = lines.findIndex((screenLine) => screenLine.amount);
  const datesFirst =
    firstDateLineIndex !== -1 && (firstAmountLineIndex === -1 || firstDateLineIndex <= firstAmountLineIndex);
  // Only treat "+" as money in if the list also uses "-" (bank-app style), else signs are ambiguous.
  const usesBothSigns =
    lines.some((screenLine) => screenLine.amount?.sign === "+") && lines.some((screenLine) => screenLine.amount?.sign === "-");

  const transactions: SoaTransaction[] = [];
  let currentDate: PartialDate | null = null;
  let previousDescription = "";
  let pendingTransaction: {
    description: string;
    amount: NonNullable<ScreenLine["amount"]>;
    date: PartialDate | null;
  } | null = null;

  const emitTransaction = (
    transaction: NonNullable<typeof pendingTransaction>,
    transactionDate: PartialDate | null,
  ) => {
    const resolvedDate = transactionDate ?? currentDate;
    if (
      !resolvedDate ||
      !transaction.description ||
      SCREEN_SKIP.test(transaction.description) ||
      transaction.amount.value === 0
    ) return;
    let year = resolvedDate.year ?? referenceDate.getFullYear();
    const candidateDate = new Date(year, resolvedDate.month - 1, resolvedDate.day);
    if (!resolvedDate.year && candidateDate > referenceDate) year -= 1; // "Dec 28" seen in January = last year
    const isCredit = transaction.amount.cr || (usesBothSigns && transaction.amount.sign === "+");
    const type = txType(transaction.description, isCredit);
    const isNegativeAmount = type === "payment" || type === "credit";
    transactions.push({
      date: `${year}-${padTwoDigits(resolvedDate.month)}-${padTwoDigits(resolvedDate.day)}`,
      description: transaction.description,
      amount: Math.round((isNegativeAmount ? -transaction.amount.value : transaction.amount.value) * 100) / 100,
      type,
      category: categorize(transaction.description, type),
    });
  };

  for (const screenLine of lines) {
    const isDateOnlyLine = screenLine.date && !screenLine.amount && !screenLine.text;
    if (pendingTransaction && !datesFirst && isDateOnlyLine) {
      emitTransaction(pendingTransaction, screenLine.date);
      pendingTransaction = null;
      continue;
    }
    if (pendingTransaction) {
      emitTransaction(pendingTransaction, pendingTransaction.date);
      pendingTransaction = null;
    }
    if (screenLine.date && (datesFirst || !screenLine.amount)) currentDate = screenLine.date;
    if (screenLine.amount) {
      const description = screenLine.text || previousDescription;
      pendingTransaction = {
        description,
        amount: screenLine.amount,
        date: screenLine.date ? screenLine.date : null,
      };
      previousDescription = "";
      if (datesFirst || screenLine.date) {
        emitTransaction(pendingTransaction, pendingTransaction.date);
        pendingTransaction = null;
      }
    } else if (screenLine.text) {
      previousDescription = screenLine.text;
    }
  }
  if (pendingTransaction) emitTransaction(pendingTransaction, pendingTransaction.date);

  // Overlapping screenshots repeat lines; keep one of each.
  const seenTransactions = new Set<string>();
  return transactions.filter((transaction) => {
    const transactionKey = `${transaction.date}|${transaction.description}|${transaction.amount}`;
    if (seenTransactions.has(transactionKey)) return false;
    seenTransactions.add(transactionKey);
    return true;
  });
}
