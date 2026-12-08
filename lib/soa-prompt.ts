import { CATEGORIES } from "./constants";

export function soaPrompt(statementText?: string): string {
  return `You extract transactions from a Philippine credit card Statement of Account (SOA). ${
    statementText
      ? "The statement text (extracted from a PDF, columns separated by spaces) is below."
      : "The statement pages are in the attached images."
  }
Return ONLY a JSON object, no prose, in exactly this shape:
{"bank":string|null,"cardName":string|null,"last4":string|null,"statementDate":"YYYY-MM-DD"|null,"dueDate":"YYYY-MM-DD"|null,"totalDue":number|null,"minimumDue":number|null,"creditLimit":number|null,
 "transactions":[{"date":"YYYY-MM-DD","description":string,"amount":number,"type":"charge"|"payment"|"credit"|"fee"|"interest","category":string}]}
Rules:
- Include every individual transaction line: purchases, installment billings, fees, interest, finance charges, payments, refunds and reversals.
- Exclude summary lines: previous balance, statement balance, totals, subtotals, minimum due, credit limit, available credit, rewards points.
- Use the transaction (sale) date, not the posting date, when both are shown. Infer the year from the statement date; a January statement can list December transactions from the previous year.
- amount is in PHP. Charges, fees and interest are positive. Payments, credits, refunds and reversals are negative. For foreign purchases use the PHP amount, not the foreign one.
- description: a clean merchant name (e.g. "Jollibee", "Shopee", "Meralco"); keep installment counters like "3/12"; drop reference numbers and long codes.
- category must be one of: ${CATEGORIES.join(", ")}. Payments use "Payments"; fees and interest use "Fees & Interest".
- If the statement covers several cards (e.g. supplementary), use the principal card's last 4 digits for last4.${
    statementText ? `\n\nSTATEMENT TEXT:\n${statementText}` : ""
  }`;
}
