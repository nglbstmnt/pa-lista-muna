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
  onSelect: (e: Expense) => void;
}

const PAGE = 60;

/** The lined notebook page that holds the expense list. */
export function Kuwaderno({ title, expenses, cards, hasAny, onSelect }: Props) {
  const [shown, setShown] = useState(PAGE);
  useEffect(() => setShown(PAGE), [title]);
  const byId = new Map(cards.map((c) => [c.id, c]));
  const total = expenses.reduce((a, e) => a + e.amount, 0);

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
            {expenses.slice(0, shown).map((e) => (
              <ExpenseRow key={e.id} expense={e} card={byId.get(e.cardId)} onClick={() => onSelect(e)} />
            ))}
          </ul>
          {expenses.length > shown && (
            <div className="mt-2 pl-[62px]">
              <Button onClick={() => setShown((n) => n + 100)}>Ipakita pa ({expenses.length - shown})</Button>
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
