"use client";
import { useState } from "react";
import Link from "next/link";
import { Clock, Lock, Users } from "lucide-react";
import Guard from "@/components/Guard";
import ProfileForm from "@/components/participant/ProfileForm";
import Wallet from "@/components/participant/Wallet";
import { Badge, Empty, Loading, Notice, Stat } from "@/components/ui";
import { useDocs } from "@/lib/client";
import { CATEGORIES } from "@/lib/constants";
import { ineligibleReason } from "@/lib/eligibility";
import { hourlyRate, inr } from "@/lib/money";
import type { Study, Submission, UserDoc } from "@/types";

function Feed({ profile, submissions }: { profile: UserDoc; submissions: Submission[] }) {
  const studies = useDocs<Study>("studies", { status: "active" });
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("newest");

  if (!profile.demographics) return <Notice>Complete your demographic profile to see studies that match you.</Notice>;
  if (studies.loading) return <Loading />;

  const mine = new Map(submissions.map((s) => [s.studyId, s]));
  const rate = (s: Study) => hourlyRate(s.rewardPerUser, s.estimatedMinutes);
  const rows = studies.data
    .filter((s) => !ineligibleReason(profile, s) && (!category || s.category === category))
    .filter((s) => ["started", "expired", undefined].includes(mine.get(s.id)?.status))
    .sort((a, b) => (sort === "reward" ? b.rewardPerUser - a.rewardPerUser : sort === "hourly" ? rate(b) - rate(a) : b.createdAt - a.createdAt));

  return (
    <div className="space-y-4">
      {profile.kycStatus !== "verified" && <Notice tone="warn">You can browse studies now. Taking them unlocks once your KYC is verified.</Notice>}
      {studies.error && <Notice tone="error">{studies.error}</Notice>}
      <div className="flex flex-wrap gap-3">
        <label><span className="label">Category</span>
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {Object.entries(CATEGORIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label><span className="label">Sort by</span>
          <select className="input" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest</option><option value="reward">Highest reward</option><option value="hourly">Best hourly rate</option>
          </select>
        </label>
      </div>
      {rows.length === 0 && <Empty>No matching studies right now. New ones appear here automatically.</Empty>}
      {rows.map((s) => {
        const started = mine.get(s.id)?.status === "started";
        const locked = profile.approvalScore < s.minApprovalScore;
        return (
          <article key={s.id} className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <Badge value={CATEGORIES[s.category]} />
              <h3 className="mt-1 font-semibold">{s.title}</h3>
              <p className="text-sm text-slate-600">{s.researcherName}</p>
              <p className="mt-2 flex flex-wrap gap-4 text-sm text-slate-600">
                <span className="flex items-center gap-1"><Clock className="size-4" />{s.estimatedMinutes} min</span>
                <span>≈ {inr(rate(s))}/hr</span>
                <span className="flex items-center gap-1"><Users className="size-4" />{Math.max(0, s.totalSpots - s.filledSpots)} places left</span>
              </p>
            </div>
            <div className="flex items-center gap-3 sm:flex-col sm:items-end">
              <p className="text-2xl font-bold">{inr(s.rewardPerUser)}</p>
              {locked ? <p className="flex items-center gap-1 text-sm text-slate-500"><Lock className="size-4" />Needs {s.minApprovalScore}% approval</p>
                : profile.kycStatus !== "verified" ? <p className="text-sm text-slate-500">Needs KYC</p>
                : <Link className="btn-primary" href={`/study/${s.id}`}>{started ? "Resume study" : "Take study"}</Link>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function Dashboard({ profile }: { profile: UserDoc }) {
  const subs = useDocs<Submission>("submissions", { participantId: profile.uid });
  const [tab, setTab] = useState(profile.demographics ? "studies" : "profile");
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Hello, {profile.name}</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Approval rating" value={`${profile.approvalScore}%`} hint={`${profile.approvedCount} approved · ${profile.rejectedCount} rejected`} />
        <Stat label="Available balance" value={inr(profile.walletAvailable)} />
        <Stat label="KYC status" value={<Badge value={profile.kycStatus} />} />
      </div>
      <nav className="flex flex-wrap gap-2">
        {[["studies", "Available studies"], ["profile", "Profile & KYC"], ["wallet", "Wallet"]].map(([k, l]) => (
          <button key={k} aria-pressed={tab === k} className={tab === k ? "btn-primary" : "btn-ghost"} onClick={() => setTab(k)}>{l}</button>
        ))}
      </nav>
      {subs.error && <Notice tone="error">{subs.error}</Notice>}
      {tab === "studies" && <Feed profile={profile} submissions={subs.data} />}
      {tab === "profile" && <ProfileForm profile={profile} />}
      {tab === "wallet" && <Wallet profile={profile} submissions={subs.data} />}
    </div>
  );
}

export default function Page() {
  return <Guard role="participant">{(p) => <Dashboard profile={p} />}</Guard>;
}
