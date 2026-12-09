import { cn } from "@/lib/cn";
import { peso, shortDate } from "@/lib/format";
import { cardLabel } from "@/lib/money";
import type { Card, Expense } from "@/lib/types";

/** Returns one selectable expense row for Kuwaderno, styling paid expenses as settled. */
export function ExpenseRow({ expense, card, onClick }: { expense: Expense; card?: Card; onClick: () => void }) {
  const paid = expense.status === "Paid";
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="grid min-h-14 w-full grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3 border-b border-ruled py-1.5 pr-5 pl-[62px] text-left transition hover:bg-tindahan/15"
      >
        <span className="text-[13px] font-semibold whitespace-nowrap text-muted">{shortDate(expense.date)}</span>
        <span className="min-w-0">
          <span className={cn("block truncate font-semibold", paid && "text-muted line-through")}>{expense.merchant || "—"}</span>
          <span className="block truncate text-[13px] text-muted">
            {expense.category} · {cardLabel(card)}
            {paid && " · Bayad na"}
          </span>
        </span>
        <span
          className={cn(
            "text-right font-display text-[19px] font-bold whitespace-nowrap",
            paid && "text-muted line-through",
            expense.amount < 0 && !paid && "text-[#2E7D4F]",
          )}
        >
          {peso(expense.amount, true)}
        </span>
      </button>
    </li>
  );
}
