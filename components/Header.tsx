"use client";

import { cn } from "@/lib/cn";
import type { SessionUser } from "@/lib/types";
import { Button, IconButton } from "./ui/Button";
import { LogoMark } from "./ui/Logo";
import { UserMenu } from "./UserMenu";

interface HeaderProps {
  user: SessionUser;
  connection: "loading" | "ok" | "error";
  statusLabel: string;
  isBusy: boolean;
  onRefresh: () => void;
  onUpload: () => void;
  onAdd: () => void;
}

/** Returns the app header with connection status and primary actions, used at the top of Dashboard. */
export function Header({ user, connection, statusLabel, isBusy, onRefresh, onUpload, onAdd }: HeaderProps) {
  const connectionIndicatorClass = { loading: "bg-[#9A9182]", ok: "bg-[#58C27D]", error: "bg-[#EF6A55]" }[connection];
  return (
    <header className="border-b-[3px] border-tinta bg-tindahan text-tinta">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-[max(4vw,16px)] py-4">
        <div className="flex items-center gap-3.5">
          <LogoMark />
          <div>
            <h1 className="font-display text-4xl leading-none font-extrabold tracking-tight">PaLista</h1>
            <p className="font-hand text-[22px] leading-none text-[#8E2414]">Swipe ngayon, bayad mamaya.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex min-h-9 items-center gap-2 rounded-full bg-tinta px-3.5 text-sm font-semibold text-papel" role="status">
            <i className={cn("size-2.5 rounded-full", connectionIndicatorClass)} aria-hidden="true" />
            {statusLabel}
          </span>
          <IconButton label="I-refresh" onClick={onRefresh} disabled={isBusy}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5" />
            </svg>
          </IconButton>
          <Button variant="dark" onClick={onUpload} disabled={isBusy}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
            </svg>
            I-upload
          </Button>
          <Button className="bg-papel" onClick={onAdd} disabled={isBusy}>
            + Ilista
          </Button>
          <UserMenu user={user} />
        </div>
      </div>
    </header>
  );
}
