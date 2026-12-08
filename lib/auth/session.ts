// Reads the signed-in user on the server and applies the optional ALLOWED_EMAILS list.
import type { SessionUser } from "../types";
import { auth } from "./server";

const allowed = () =>
  (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

export const isAllowed = (email?: string | null) => {
  const list = allowed();
  return list.length === 0 || (!!email && list.includes(email.toLowerCase()));
};

export type UserState = { status: "signed-out" } | { status: "blocked"; user: SessionUser } | { status: "ok"; user: SessionUser };

export async function currentUser(): Promise<UserState> {
  try {
    const { data } = await auth.getSession();
    const u = data?.user as { id?: string; name?: string | null; email?: string | null; image?: string | null } | undefined;
    if (!u?.id) return { status: "signed-out" };
    const user: SessionUser = { id: u.id, name: u.name ?? null, email: u.email ?? null, image: u.image ?? null };
    return isAllowed(user.email) ? { status: "ok", user } : { status: "blocked", user };
  } catch {
    return { status: "signed-out" };
  }
}
