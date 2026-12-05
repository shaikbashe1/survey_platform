"use client";
import { useEffect, useState } from "react";
import { inr } from "@/lib/money";
import type { PlatformStats } from "@/types";
import { Stat } from "./ui";

export default function LiveStats() {
  const [s, setStats] = useState<PlatformStats | null>(null);
  useEffect(() => {
    const load = () => fetch("/api/stats").then((r) => (r.ok ? r.json() : null)).then((d) => d && setStats(d)).catch(() => {});
    load();
    const timer = setInterval(load, 60_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <section aria-label="Live platform stats" className="grid gap-4 sm:grid-cols-3">
      <Stat label="Verified users" value={s ? s.verifiedUsers.toLocaleString("en-IN") : "—"} />
      <Stat label="Studies completed" value={s ? s.studiesCompleted.toLocaleString("en-IN") : "—"} />
      <Stat label="UPI payouts disbursed" value={s ? inr(s.payoutsDisbursed) : "—"} />
    </section>
  );
}
