import type { SetupState } from "@/hooks/usePaLista";

/** Renders inline code formatting for setup commands and environment variable names. */
const Code = ({ children }: { children: string }) => <code className="rounded bg-kraft px-1.5 py-0.5 text-sm break-all">{children}</code>;

/** Explains database setup or connection errors when the dashboard cannot load data. */
export function SetupNotice({ setup }: { setup: SetupState }) {
  const unreachable = !!setup.error;
  return (
    <section className="mx-auto mt-6 max-w-[1240px] px-[max(4vw,16px)]">
      <div className="rounded-[20px] border-[1.5px] border-sign bg-white p-5">
        <h2 className="font-display text-2xl font-extrabold">{unreachable ? "Hindi maabot ang database" : "I-connect muna ang Neon database"}</h2>
        {unreachable ? (
          <>
            <p className="mt-2 text-muted">{setup.error}</p>
            <p className="mt-2">
              Tingnan kung tama ang <Code>DATABASE_URL</Code> at buhay ang Neon project mo, tapos pindutin ang refresh.
            </p>
          </>
        ) : (
          <ol className="mt-3 list-decimal space-y-1 pl-5">
            <li>
              Sa Vercel project mo: <b>Storage → Create Database → Neon → Free</b>, at i-connect sa project.
            </li>
            <li>
              Sa computer mo: <Code>vercel env pull .env.local</Code> para makuha ang <Code>DATABASE_URL</Code>.
            </li>
            <li>
              I-restart ang <Code>npm run dev</Code>. Ako na ang gagawa ng mga table.
            </li>
          </ol>
        )}
      </div>
    </section>
  );
}
