import { redirect } from "next/navigation";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { LogoMark } from "@/components/ui/Logo";
import { authConfigured } from "@/lib/auth/server";
import { currentUser } from "@/lib/auth/session";

export const metadata = { title: "Mag-sign in · PaLista" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const state = await currentUser();
  if (state.status === "ok") redirect("/");
  const { error } = await searchParams;
  const configured = authConfigured();

  return (
    <main className="grid min-h-screen place-items-center bg-tindahan px-4 py-10">
      <div className="w-full max-w-[440px] rounded-[28px] border-[3px] border-tinta bg-papel p-8 shadow-[8px_8px_0_#1A1714]">
        <div className="flex items-center gap-3.5">
          <LogoMark size={60} />
          <div>
            <h1 className="font-display text-[44px] leading-none font-extrabold tracking-tight">PaLista</h1>
            <p className="font-hand text-2xl leading-none text-sign">Swipe ngayon, bayad mamaya.</p>
          </div>
        </div>

        <div className="kuwaderno mt-7 overflow-hidden rounded-2xl border-[1.5px] border-tinta">
          {["Lahat ng card mo, isang lista", "I-upload ang SOA, ako na ang bahala", "Malalaman mo agad kung malapit na ang due"].map((featureDescription) => (
            <p key={featureDescription} className="flex h-11 items-center border-b border-ruled pr-4 pl-[62px] font-hand text-[22px] last:border-b-0">
              {featureDescription}
            </p>
          ))}
        </div>

        <div className="mt-7">
          {state.status === "blocked" ? (
            <>
              <p className="text-sm font-semibold text-sign">
                Hindi pinapayagan ang {state.user.email ?? "account na ito"}. Mag-sign out at gamitin ang account na nasa ALLOWED_EMAILS.
              </p>
              <SignOutButton className="mt-4 min-h-12 w-full rounded-full border-[1.5px] border-tinta bg-white font-semibold hover:bg-kraft" />
            </>
          ) : !configured ? (
            <p className="text-sm font-semibold text-sign">
              Hindi pa naka-setup ang sign in. Ilagay ang NEON_AUTH_BASE_URL at NEON_AUTH_COOKIE_SECRET (32+ characters) sa .env.local, tapos i-restart ang app.
            </p>
          ) : (
            <>
              <GoogleSignInButton />
              {error && <p className="mt-4 text-sm font-semibold text-sign">Hindi natuloy ang sign in. Subukan ulit.</p>}
            </>
          )}
        </div>

        <p className="mt-5 text-center text-sm text-muted">Sa iyo lang makikita ang lista mo.</p>
      </div>
    </main>
  );
}
