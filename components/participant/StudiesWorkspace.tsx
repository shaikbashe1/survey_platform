"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Clock, Folder, Hourglass, Languages, Lock, Users } from "lucide-react";
import { Badge, Loading, Notice } from "@/components/ui";
import { useDocs } from "@/lib/client";
import { CATEGORIES } from "@/lib/constants";
import { ineligibleReason } from "@/lib/eligibility";
import { hourlyRate, inr } from "@/lib/money";
import type { Study, Submission, UserDoc } from "@/types";

function Row({ study, selected, onSelect }: { study: Study; selected: boolean; onSelect: () => void }) {
  return (
    <li>
      <button onClick={onSelect} aria-current={selected ? "true" : undefined}
        className={`w-full cursor-pointer rounded-xl border p-3 text-left ${selected ? "border-brand-600 bg-brand-50" : "border-slate-200 bg-white hover:border-slate-300"}`}>
        <p className="line-clamp-2 font-medium">{study.title}</p>
        <p className="mt-0.5 truncate text-sm text-slate-500">{study.researcherName}</p>
        <p className="mt-2 flex items-center gap-3 text-sm text-slate-600">
          <b className="text-slate-900">{inr(study.rewardPerUser)}</b>
          <span>{study.estimatedMinutes} min</span>
          <span>{inr(hourlyRate(study.rewardPerUser, study.estimatedMinutes))}/hr</span>
        </p>
      </button>
    </li>
  );
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title}<span className="rounded-full bg-slate-200 px-2 py-0.5 text-slate-700">{count}</span>
      </h2>
      {children}
    </section>
  );
}

function VerifyCard({ profile, onAbout }: { profile: UserDoc; onAbout: () => void }) {
  if (profile.kycStatus === "verified") return null;
  const pending = profile.kycStatus === "pending";
  return (
    <button onClick={onAbout} className="flex w-full cursor-pointer items-start gap-3 rounded-xl border border-brand-100 bg-brand-50 p-3 text-left hover:border-brand-600">
      <Languages className="mt-0.5 size-5 shrink-0 text-brand-600" />
      <span>
        <b className="block text-sm text-brand-900">{pending ? "Verification under review" : "Unlock language studies"}</b>
        <span className="text-sm text-slate-600">
          {pending ? "We are checking your details. You can still browse studies." : "Verify your ID and UPI to start studies in Telugu, Hindi, Tamil and more."}
        </span>
        {!pending && <span className="mt-1 block text-sm font-medium text-brand-600">Start verification →</span>}
      </span>
    </button>
  );
}

function Detail({ study, profile, onBack, onAbout }: { study: Study; profile: UserDoc; onBack: () => void; onAbout: () => void }) {
  const locked = profile.approvalScore < study.minApprovalScore;
  const needsKyc = profile.kycStatus !== "verified";
  const left = Math.max(0, study.totalSpots - study.filledSpots);
  const facts = [
    { icon: null, label: "Reward", value: inr(study.rewardPerUser) },
    { icon: null, label: "Hourly rate", value: `${inr(hourlyRate(study.rewardPerUser, study.estimatedMinutes))}/hr` },
    { icon: Clock, label: "Estimated time", value: `${study.estimatedMinutes} min` },
    { icon: Users, label: "Places left", value: String(left) },
  ];
  return (
    <article className="mx-auto max-w-2xl space-y-6 p-4 md:p-8">
      <button onClick={onBack} className="btn-ghost md:hidden"><ArrowLeft className="size-4" />All studies</button>
      <header className="space-y-2">
        <Badge value={CATEGORIES[study.category]} />
        <h1 className="text-2xl font-bold">{study.title}</h1>
        <p className="text-slate-600">by {study.researcherName}</p>
      </header>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {facts.map((f) => (
          <div key={f.label} className="rounded-xl bg-white p-3 shadow-sm">
            <dt className="text-xs text-slate-500">{f.label}</dt>
            <dd className="mt-1 text-lg font-bold tabular-nums">{f.value}</dd>
          </div>
        ))}
      </dl>
      <section className="rounded-xl bg-white p-5 shadow-sm">
        <h2 className="mb-2 font-semibold">About this study</h2>
        <p className="whitespace-pre-wrap text-slate-700">{study.description}</p>
        <p className="mt-3 text-sm text-slate-500">{study.questions.length} questions · includes an attention check · rushed or inattentive answers are rejected.</p>
      </section>
      {locked && <Notice tone="warn"><Lock className="mr-1 inline size-4" />This study needs an approval rating of {study.minApprovalScore}% or higher. Yours is {profile.approvalScore}%.</Notice>}
      {needsKyc && (profile.kycStatus === "pending"
        ? <Notice tone="warn">Your verification is under review. You can start this study once it is approved.</Notice>
        : <Notice tone="warn">Verify your ID and UPI before starting.{" "}<button className="cursor-pointer font-medium underline" onClick={onAbout}>Go to About You</button></Notice>)}
      {locked || needsKyc || left === 0
        ? <button className="btn-primary w-full sm:w-auto" disabled>{left === 0 ? "No places left" : "Start Study"}</button>
        : <Link href={`/study/${study.id}`} className="btn-primary w-full sm:w-auto">Start Study</Link>}
    </article>
  );
}

export default function StudiesWorkspace({ profile, submissions, onAbout }: { profile: UserDoc; submissions: Submission[]; onAbout: () => void }) {
  const studies = useDocs<Study>("studies", { status: "active" });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { open, inProgress } = useMemo(() => {
    const mine = new Map(submissions.map((s) => [s.studyId, s.status]));
    const eligible = studies.data
      .filter((s) => !ineligibleReason(profile, s))
      .filter((s) => ["started", "expired", undefined].includes(mine.get(s.id)))
      .sort((a, b) => b.createdAt - a.createdAt);
    return { open: eligible.filter((s) => mine.get(s.id) !== "started"), inProgress: eligible.filter((s) => mine.get(s.id) === "started") };
  }, [studies.data, submissions, profile]);

  const selected = [...open, ...inProgress].find((s) => s.id === selectedId) ?? null;
  const total = open.length;

  return (
    <div className="flex h-[calc(100dvh-6.5rem)] md:h-[calc(100dvh-3.5rem)]">
      <aside aria-label="Study list" className={`${selected ? "hidden md:flex" : "flex"} w-full shrink-0 flex-col gap-6 overflow-y-auto border-r border-slate-200 bg-white p-4 md:w-80`}>
        {studies.loading ? <Loading /> : (
          <>
            {studies.error && <Notice tone="error">{studies.error}</Notice>}
            {!profile.demographics && <Notice>Fill in your details so we can match studies to you.</Notice>}
            <Section title="Studies" count={total}>
              {total === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
                  <Hourglass className="size-8 text-slate-400" />
                  <p className="font-medium">Waiting for studies</p>
                  <p className="text-sm text-slate-500">Nothing matches you right now. Make sure your details are complete.</p>
                  <button onClick={onAbout} className="min-h-10 cursor-pointer text-sm font-medium text-brand-600 underline">Update your profile details</button>
                </div>
              ) : (
                <ul className="space-y-2">{open.map((s) => <Row key={s.id} study={s} selected={s.id === selectedId} onSelect={() => setSelectedId(s.id)} />)}</ul>
              )}
            </Section>
            <Section title="Projects" count={inProgress.length}>
              {inProgress.length === 0 ? (
                <p className="flex items-center gap-2 text-sm text-slate-500"><Folder className="size-4" />Studies you have started will be kept here.</p>
              ) : (
                <ul className="space-y-2">
                  {inProgress.map((s) => (
                    <li key={s.id}>
                      <button onClick={() => setSelectedId(s.id)} className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3 text-left ${s.id === selectedId ? "border-brand-600 bg-brand-50" : "border-slate-200 hover:border-slate-300"}`}>
                        <Folder className="size-5 shrink-0 text-amber-500" />
                        <span className="min-w-0"><span className="block truncate font-medium">{s.title}</span><span className="text-sm text-slate-500">In progress · resume</span></span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
            <VerifyCard profile={profile} onAbout={onAbout} />
          </>
        )}
        <p className="mt-auto pt-2 text-center text-xs text-slate-500">New studies appear here automatically. No need to refresh.</p>
      </aside>

      <section aria-label="Study details" className={`${selected ? "block" : "hidden md:block"} min-w-0 flex-1 overflow-y-auto bg-[#F4F6F9]`}>
        {selected
          ? <Detail study={selected} profile={profile} onBack={() => setSelectedId(null)} onAbout={onAbout} />
          : <div className="grid h-full place-items-center p-8 text-center text-slate-500"><p>Select a study to see its details.</p></div>}
      </section>
    </div>
  );
}
