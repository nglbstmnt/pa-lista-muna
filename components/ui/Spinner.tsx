/** Returns the animated loading indicator used by Progress. */
export function Spinner() {
  return <div aria-hidden="true" className="size-7 flex-none animate-spin rounded-full border-4 border-ruled border-t-tindahan" />;
}

/** Renders a loading status with a spinner, title, and optional detail. */
export function Progress({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl border-[1.5px] border-ruled bg-white p-4" role="status">
      <Spinner />
      <div>
        <p className="font-semibold">{title}</p>
        {detail && <p className="text-sm text-muted">{detail}</p>}
      </div>
    </div>
  );
}
