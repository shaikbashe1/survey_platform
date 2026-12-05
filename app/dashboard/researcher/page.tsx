"use client";
import Link from "next/link";
import { Plus } from "lucide-react";
import Guard from "@/components/Guard";
import { Badge, Empty, Loading, Notice, Progress, Stat } from "@/components/ui";
import { useDocs } from "@/lib/client";
import { CATEGORIES } from "@/lib/constants";
import { inr } from "@/lib/money";
import type { Study, UserDoc } from "@/types";

function Dashboard({ profile }: { profile: UserDoc }) {
  const studies = useDocs<Study>("studies", { researcherId: profile.uid });
  const sum = (f: (s: Study) => number) => studies.data.reduce((t, s) => t + f(s), 0);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{profile.organization || profile.name}</h1>
        <Link className="btn-primary" href="/dashboard/researcher/create"><Plus className="size-4" />Create study</Link>
      </div>
      {!profile.pilotUsed && <Notice>Your first pilot study is free of platform fees.</Notice>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Active studies" value={studies.data.filter((s) => s.status === "active").length} />
        <Stat label="Approved responses" value={sum((s) => s.approvedCount)} />
        <Stat label="Awaiting your review" value={sum((s) => s.pendingCount)} />
      </div>
      {studies.error && <Notice tone="error">{studies.error}</Notice>}
      {studies.loading ? <Loading /> : studies.data.length === 0 ? (
        <Empty>You have no studies yet. <Link className="text-brand-600 underline" href="/dashboard/researcher/create">Create your first study</Link></Empty>
      ) : (
        [...studies.data].sort((a, b) => b.createdAt - a.createdAt).map((s) => (
          <Link key={s.id} href={`/dashboard/researcher/study/${s.id}`} className="card block hover:border-brand-600">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">{s.title}</h2><Badge value={s.status} />
            </div>
            <p className="my-2 text-sm text-slate-600">{CATEGORIES[s.category]} · {inr(s.totalBudget)} budget · {s.approvedCount}/{s.totalSpots} approved · {s.pendingCount} to review</p>
            <Progress value={s.approvedCount} max={s.totalSpots} label="Approved responses" />
          </Link>
        ))
      )}
    </div>
  );
}

export default function Page() {
  return <Guard role="researcher">{(p) => <Dashboard profile={p} />}</Guard>;
}
