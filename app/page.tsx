import { redirect } from "next/navigation";
import { Dashboard } from "@/components/Dashboard";
import { ConfirmProvider } from "@/components/ui/Confirm";
import { ToastProvider } from "@/components/ui/Toast";
import { currentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function Home() {
  const state = await currentUser();
  if (state.status === "signed-out") redirect("/login");
  if (state.status === "blocked") redirect("/login?error=AccessDenied");

  return (
    <ToastProvider>
      <ConfirmProvider>
        <Dashboard user={state.user} />
      </ConfirmProvider>
    </ToastProvider>
  );
}
