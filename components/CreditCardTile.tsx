import { peso } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { CardStats } from "@/lib/money";
import type { Card } from "@/lib/types";
import { Chip } from "./ui/Chip";
import { Meter } from "./ui/Meter";
import { Stamp } from "./ui/Stamp";

interface Props {
  card: Card;
  stats: CardStats;
  selected: boolean;
  onView: () => void;
  onMarkPaid: () => void;
  onEdit: () => void;
}

/** Returns a formatted peso amount with smaller centavos, used for card balances. */
function PesoAmount({ value }: { value: number }) {
  const [whole, cents] = peso(value, true).split(".");
  return (
    <>
      {whole}
      <span className="text-[0.55em] tracking-normal">.{cents}</span>
    </>
  );
}

/** Returns a due-status chip when the card balance or due date needs attention. */
function DueChip({ stats }: { stats: CardStats }) {
  if (stats.balance <= 0) return <Chip>Bayad na</Chip>;
  if (stats.daysToDue == null) return null;
  if (stats.daysToDue === 0) return <Chip tone="red">Due ngayon!</Chip>;
  if (stats.daysToDue <= 5) return <Chip tone="red">Malapit na due mo · {stats.daysToDue} araw</Chip>;
  return <Chip tone="paper">Due in {stats.daysToDue} days</Chip>;
}

/** Returns a card summary tile with balance and actions; rendered by CardGrid. */
export function CreditCardTile({ card, stats, selected, onView, onMarkPaid, onEdit }: Props) {
  const over = stats.overLimit;
  const actionBtn = cn(
    "min-h-10 rounded-full border-[1.5px] px-3.5 text-sm font-semibold transition hover:border-tindahan",
    over ? "border-tinta text-tinta" : "border-muted text-papel",
  );
  return (
    <article
      className={cn(
        "relative flex min-h-60 flex-col gap-3.5 overflow-hidden rounded-[22px] border-[1.5px] p-5",
        over ? "border-tinta bg-white text-tinta" : "border-tinta bg-tinta text-papel",
        selected && "outline-3 outline-offset-3 outline-tindahan",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 text-sm font-semibold">
          <p className="font-display text-xl tracking-tight">{card.name || card.bank || "Card"}</p>
          <p className={over ? "text-muted" : "text-muted-light"}>
            {card.bank && card.name && <span className="whitespace-nowrap">{card.bank} · </span>}
            {card.last4 && <span className="whitespace-nowrap">•••• {card.last4}</span>}
          </p>
        </div>
        <DueChip stats={stats} />
      </div>

      <div>
        <p className={cn("text-[13px]", over ? "text-muted" : "text-muted-light")}>Utang sa card na ito</p>
        <p className="font-display text-[clamp(34px,4vw,44px)] leading-none font-extrabold tracking-[-1.5px] whitespace-nowrap">
          <PesoAmount value={stats.balance} />
        </p>
      </div>

      {stats.usedPct == null ? (
        <p className="text-[13px] text-muted-light">Ilagay ang credit limit para makita ang gamit</p>
      ) : (
        // Over the limit, the stamp sits on the (full, red) bar so the amount above stays readable.
        <div className={cn("relative", over && "py-3")}>
          <Meter value={stats.usedPct} tone={over ? "red" : "yellow"} track={over ? "light" : "dark"} />
          {over && <Stamp size="sm" className="absolute top-1/2 right-2 -translate-y-1/2" />}
        </div>
      )}

      <div className={cn("flex flex-wrap justify-between gap-2.5 text-[13px]", over ? "text-muted" : "text-muted-light")}>
        <span>{stats.usedPct != null && `${Math.round(stats.usedPct)}% ng ${peso(card.limit)}`}</span>
        <span>Ngayong cycle {peso(stats.cycleSpend)}</span>
      </div>

      <div className="mt-auto flex flex-wrap gap-2">
        <button type="button" className={actionBtn} onClick={onView}>
          {selected ? "Lahat ng card" : "Tingnan"}
        </button>
        {stats.balance > 0 && (
          <button type="button" className={actionBtn} onClick={onMarkPaid}>
            Bayad na lahat
          </button>
        )}
        <button type="button" className={actionBtn} onClick={onEdit}>
          Edit
        </button>
      </div>

    </article>
  );
}
