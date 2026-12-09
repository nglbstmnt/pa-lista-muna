"use client";

import { useEffect, useState } from "react";
import { peso } from "@/lib/format";
import type { Card, Expense } from "@/lib/types";
import { ExpenseRow } from "./ExpenseRow";
import { Button } from "./ui/Button";

interface Props {
  title: string;
  expenses: Expense[];
  cards: Card[];
  hasAny: boolean;
  onSelect: (expense: Expense) => void;
}

const INITIAL_PAGE_SIZE = 60;

/** Returns a paginated, lined expense list with totals; displayed in the dashboard. */
export function Kuwaderno({ title, expenses, cards, hasAny, onSelect }: Props) {
  const [visibleExpenseCount, setVisibleExpenseCount] = useState(INITIAL_PAGE_SIZE);
  useEffect(() => setVisibleExpenseCount(INITIAL_PAGE_SIZE), [title]);
  const cardsById = new Map(cards.map((card) => [card.id, card]));
  const total = expenses.reduce((sum, expense) => sum + expense.amount, 0);

  return (
    <div className="kuwaderno overflow-hidden rounded-[20px] border-[1.5px] border-tinta pb-2">
      <div className="flex h-16 items-center justify-between border-b-2 border-ruled pr-5 pl-[62px]">
        <span className="font-hand text-[32px] text-sign">{title}</span>
        {expenses.length > 0 && <span className="text-sm text-muted">{expenses.length} linya</span>}
      </div>

      {expenses.length === 0 ? (
        <div className="py-9 pr-5 pl-[62px] text-muted">
          <p className="font-hand text-[28px] text-tinta">{hasAny ? "Walang tugma sa filter mo." : "Wala pang nakalista."}</p>
          {hasAny ? "Subukan ang ibang buwan o card." : "Pindutin ang “+ Ilista” o mag-upload ng SOA para magsimula."}
        </div>
      ) : (
        <>
          <ul>
            {expenses.slice(0, visibleExpenseCount).map((expense) => (
              <ExpenseRow key={expense.id} expense={expense} card={cardsById.get(expense.cardId)} onClick={() => onSelect(expense)} />
            ))}
          </ul>
          {expenses.length > visibleExpenseCount && (
            <div className="mt-2 pl-[62px]">
              <Button onClick={() => setVisibleExpenseCount((currentCount) => currentCount + 100)}>
                Ipakita pa ({expenses.length - visibleExpenseCount})
              </Button>
            </div>
          )}
          <div className="flex items-center justify-between pt-3 pr-5 pb-1 pl-[62px]">
            <span className="font-hand text-[30px] text-sign">Total</span>
            <span className="font-display text-2xl font-extrabold text-sign">{peso(total, true)}</span>
          </div>
        </>
      )}
    </div>
  );
}
