import { CATEGORIES } from "@/lib/constants";
import { cn } from "@/lib/cn";
import type { ReviewRow } from "@/lib/types";
import { Chip } from "../ui/Chip";
import { Dropdown } from "../ui/Dropdown";

interface Props {
  rows: ReviewRow[];
  onChange: (key: number, patch: Partial<ReviewRow>) => void;
  onToggleAll: (include: boolean) => void;
}

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: c }));
const cell = "min-h-10 w-full rounded-[10px] border-[1.5px] border-ruled bg-white px-2 text-[15px]";

function TypeTag({ row }: { row: ReviewRow }) {
  if (row.duplicate) return <Chip tone="pink">Nasa lista na</Chip>;
  if (row.amount < 0) return <Chip tone="green">{row.type === "payment" ? "Payment" : "Credit"}</Chip>;
  if (row.type === "fee") return <Chip tone="kraft">Fee</Chip>;
  if (row.type === "interest") return <Chip tone="kraft">Interest</Chip>;
  return null;
}

/** Editable list of transactions found in the SOA, before they are saved. */
export function SoaReviewTable({ rows, onChange, onToggleAll }: Props) {
  const allOn = rows.length > 0 && rows.every((r) => r.include);
  return (
    <div className="max-h-[52vh] overflow-auto rounded-[14px] border-[1.5px] border-ruled bg-papel">
      <table className="w-full border-collapse text-sm">
        <thead className="hidden sm:table-header-group">
          <tr className="text-left text-[13px] text-muted">
            <th className="border-b-2 border-ruled p-1.5">
              <input type="checkbox" className="size-5.5" aria-label="Piliin lahat" checked={allOn} onChange={(e) => onToggleAll(e.target.checked)} />
            </th>
            <th className="border-b-2 border-ruled p-1.5 font-semibold">Petsa</th>
            <th className="border-b-2 border-ruled p-1.5 font-semibold">Description</th>
            <th className="border-b-2 border-ruled p-1.5 font-semibold">Category</th>
            <th className="border-b-2 border-ruled p-1.5 text-right font-semibold">Halaga</th>
            <th className="border-b-2 border-ruled p-1.5" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.key}
              className={cn(
                "grid grid-cols-[32px_minmax(0,1fr)_minmax(0,1fr)] gap-1.5 border-b border-ruled px-1 py-2 sm:table-row sm:p-0",
                r.duplicate && "opacity-60",
              )}
            >
              <td className="sm:border-b sm:border-ruled sm:p-1.5">
                <input type="checkbox" className="size-5.5" aria-label="Isama" checked={r.include} onChange={(e) => onChange(r.key, { include: e.target.checked })} />
              </td>
              <td className="col-span-2 sm:border-b sm:border-ruled sm:p-1.5">
                <input type="date" aria-label="Petsa" className={cell} value={r.date} onChange={(e) => onChange(r.key, { date: e.target.value })} />
              </td>
              <td className="col-start-2 col-end-4 sm:border-b sm:border-ruled sm:p-1.5">
                <input aria-label="Description" className={cell} value={r.description} onChange={(e) => onChange(r.key, { description: e.target.value })} />
              </td>
              <td className="col-start-2 sm:border-b sm:border-ruled sm:p-1.5">
                <Dropdown
                  size="sm"
                  ariaLabel="Category"
                  className="border-ruled"
                  value={r.category}
                  onChange={(category) => onChange(r.key, { category })}
                  options={CATEGORY_OPTIONS}
                />
              </td>
              <td className="sm:border-b sm:border-ruled sm:p-1.5">
                <input
                  type="number"
                  step="0.01"
                  aria-label="Halaga"
                  className={cn(cell, "text-right sm:max-w-32")}
                  value={r.amount}
                  onChange={(e) => onChange(r.key, { amount: parseFloat(e.target.value) || 0 })}
                />
              </td>
              <td className="col-start-2 col-end-4 sm:border-b sm:border-ruled sm:p-1.5">
                <TypeTag row={r} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
