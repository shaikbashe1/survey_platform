"use client";
import { useEffect, useRef, useState } from "react";
import { signOut } from "firebase/auth";
import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck, Wallet as WalletIcon } from "lucide-react";
import { firebase } from "@/lib/firebase";
import { inr } from "@/lib/money";
import type { UserDoc } from "@/types";

export const TABS = [
  { id: "studies", label: "Studies" },
  { id: "submissions", label: "Submissions" },
  { id: "about", label: "About You" },
  { id: "messages", label: "Messages" },
] as const;
export type TabId = (typeof TABS)[number]["id"] | "wallet";

function UserMenu({ profile, onWallet }: { profile: UserDoc; onWallet: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const initials = profile.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div ref={ref} className="relative">
      <button aria-haspopup="menu" aria-expanded={open} aria-label="Account menu" onClick={() => setOpen(!open)}
        className="grid size-10 cursor-pointer place-items-center rounded-full bg-white/15 text-sm font-semibold text-white hover:bg-white/25">
        {initials}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1 text-sm text-slate-800 shadow-lg">
          <div className="border-b border-slate-100 px-3 py-2">
            <p className="font-semibold">{profile.name}</p>
            <p className="truncate text-slate-500">{profile.email}</p>
            <p className="mt-1 text-xs text-slate-500">Approval rating {profile.approvalScore}% · {profile.approvedCount} approved</p>
          </div>
          <button role="menuitem" className="flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-3 hover:bg-slate-100" onClick={() => { setOpen(false); onWallet(); }}>
            <WalletIcon className="size-4" /> Wallet &amp; withdrawals
          </button>
          <button role="menuitem" className="flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-3 hover:bg-slate-100"
            onClick={() => signOut(firebase().auth).then(() => router.push("/"))}>
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export default function Navbar({ profile, tab, onTab }: { profile: UserDoc; tab: TabId; onTab: (t: TabId) => void }) {
  return (
    <header className="bg-[#0A1F44] text-white">
      <div className="flex h-14 items-center gap-3 px-4">
        <span className="flex items-center gap-2 font-bold"><ShieldCheck className="size-5 text-sky-300" /> Remote Gen AI</span>
        <nav aria-label="Main" className="ml-6 hidden gap-1 md:flex">
          {TABS.map((t) => (
            <button key={t.id} aria-current={tab === t.id ? "page" : undefined} onClick={() => onTab(t.id)}
              className={`min-h-10 cursor-pointer rounded-lg px-3 text-sm font-medium ${tab === t.id ? "bg-white/15 text-white" : "text-slate-300 hover:bg-white/10"}`}>
              {t.label}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={() => onTab("wallet")} aria-label={`Balance ${inr(profile.walletAvailable)}, open wallet`}
            className="min-h-9 cursor-pointer rounded-full bg-emerald-400/20 px-3 text-sm tabular-nums hover:bg-emerald-400/30">
            <span className="text-emerald-200 max-sm:sr-only">Balance </span><b>{inr(profile.walletAvailable)}</b>
          </button>
          <button onClick={() => onTab("wallet")} aria-label={`Pending ${inr(profile.walletPending)}, open wallet`}
            className="min-h-9 cursor-pointer rounded-full bg-amber-300/20 px-3 text-sm tabular-nums hover:bg-amber-300/30">
            <span className="text-amber-100 max-sm:sr-only">Pending </span><b>{inr(profile.walletPending)}</b>
          </button>
          <UserMenu profile={profile} onWallet={() => onTab("wallet")} />
        </div>
      </div>
      <nav aria-label="Main (mobile)" className="flex gap-1 overflow-x-auto px-3 pb-2 md:hidden">
        {TABS.map((t) => (
          <button key={t.id} aria-current={tab === t.id ? "page" : undefined} onClick={() => onTab(t.id)}
            className={`min-h-10 shrink-0 cursor-pointer rounded-lg px-3 text-sm font-medium ${tab === t.id ? "bg-white/15" : "text-slate-300"}`}>
            {t.label}
          </button>
        ))}
      </nav>
    </header>
  );
}
