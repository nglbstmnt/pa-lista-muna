/** Renders a section title with an optional note for dashboard content sections. */
export function SectionHeading({ id, title, note }: { id?: string; title: string; note?: string }) {
  return (
    <div className="mt-9 mb-3.5 flex flex-wrap items-end justify-between gap-3">
      <h2 id={id} className="font-display text-[32px] leading-tight font-extrabold tracking-tight">
        {title}
      </h2>
      {note && <span className="font-hand text-2xl text-muted">{note}</span>}
    </div>
  );
}
