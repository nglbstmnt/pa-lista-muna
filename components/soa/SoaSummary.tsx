import { peso } from "@/lib/format";
import type { SoaMeta } from "@/lib/types";

/** Renders one labeled SOA metadata value for the summary grid. */
function Item({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-[14px] border-[1.5px] border-ruled bg-white px-3 py-2.5 text-[13px] text-muted">
      {label}
      <b className={`block truncate text-base ${warn ? "text-sign" : "text-tinta"}`}>{value}</b>
    </div>
  );
}

/** Displays bank, statement dates, and due amounts extracted from the uploaded SOA. */
export function SoaSummary({ meta }: { meta: SoaMeta }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5">
      <Item label="Bangko / card" value={`${meta.bank || "—"}${meta.last4 ? ` •••• ${meta.last4}` : ""}`} />
      <Item label="Statement date" value={meta.statementDate || "—"} />
      <Item label="Due date" value={meta.dueDate || "—"} warn />
      <Item label="Total due" value={meta.totalDue != null ? peso(meta.totalDue, true) : "—"} />
      <Item label="Minimum due" value={meta.minimumDue != null ? peso(meta.minimumDue, true) : "—"} />
    </div>
  );
}
