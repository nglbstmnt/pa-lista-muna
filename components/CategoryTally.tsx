import { monthLabel, peso } from "@/lib/format";

/** Returns the chosen month's category totals as a ruled tile; displayed in the dashboard sidebar. */
export function CategoryTally({ month, totals }: { month: string; totals: [string, number][] }) {
  const maximumCategoryTotal = totals[0]?.[1] || 1;
  return (
    <div className="rounded-[22px] bg-ruled p-5 text-ruled-ink">
      <h3 className="text-sm font-semibold">Saan napupunta · {monthLabel(month)}</h3>
      {totals.length === 0 ? (
        <p className="mt-2.5 font-hand text-2xl">Wala pang gastos dito.</p>
      ) : (
        totals.map(([category, categoryTotal]) => (
          <div key={category} className="mt-3">
            <div className="flex justify-between gap-2 text-sm">
              <span>{category}</span>
              <span className="font-semibold whitespace-nowrap">{peso(categoryTotal)}</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-ruled-ink" style={{ width: `${(categoryTotal / maximumCategoryTotal) * 100}%` }} />
          </div>
        ))
      )}
    </div>
  );
}
