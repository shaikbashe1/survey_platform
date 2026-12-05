"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Download } from "lucide-react";
import Guard from "@/components/Guard";
import { Badge, Empty, Loading, Notice, Progress, Stat } from "@/components/ui";
import { api, useAction, useDocs } from "@/lib/client";
import { downloadCsv } from "@/lib/csv";
import { inr } from "@/lib/money";
import type { Study, Submission, UserDoc } from "@/types";

function SubmissionCard({ sub, study }: { sub: Submission; study: Study }) {
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const { busy, error, run } = useAction();
  const review = (payload: object) => run(() => api(`submissions/${sub.id}/review`, payload));
  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <Badge value={sub.status} />
        <span className="font-mono">Participant {sub.participantId.slice(0, 8)}</span>
        <span>{sub.timeTakenSeconds}s{sub.speeding && " (speeding)"}</span>
        <span className={sub.passedAttentionCheck ? "text-emerald-700" : "text-red-700"}>Attention check {sub.passedAttentionCheck ? "passed" : "failed"}</span>
        {sub.autoRejected && <Badge value="auto rejected" />}
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-medium text-brand-600">View responses</summary>
        <dl className="mt-2 space-y-2 text-sm">
          {study.questions.map((q) => (
            <div key={q.id}><dt className="text-slate-500">{q.prompt}</dt><dd className="whitespace-pre-wrap">{sub.answers[q.id]}</dd></div>
          ))}
        </dl>
      </details>
      {sub.rejectionReason && <p className="text-sm text-slate-600">Reason: {sub.rejectionReason}</p>}
      {sub.status === "pending" && (rejecting ? (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); review({ action: "reject", reason }); }}>
          <label className="block"><span className="label">Reason shown to the participant (at least 10 characters)</span>
            <textarea className="input" required minLength={10} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <div className="flex gap-2">
            <button className="btn-danger" disabled={busy}>Reject submission</button>
            <button type="button" className="btn-ghost" onClick={() => setRejecting(false)}>Keep reviewing</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy} onClick={() => review({ action: "approve" })}>Approve and pay {inr(sub.rewardAmount)}</button>
          <button className="btn-danger" disabled={busy} onClick={() => setRejecting(true)}>Reject with reason</button>
        </div>
      ))}
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}

function Manage({ profile }: { profile: UserDoc }) {
  const { id } = useParams<{ id: string }>();
  const studies = useDocs<Study>("studies", { researcherId: profile.uid });
  const subs = useDocs<Submission>("submissions", { researcherId: profile.uid, studyId: id });
  const close = useAction();
  if (studies.loading || subs.loading) return <Loading />;
  const study = studies.data.find((s) => s.id === id);
  if (!study) return <Notice tone="error">Study not found. <Link className="underline" href="/dashboard/researcher">Back to your studies</Link></Notice>;

  const submitted = subs.data.filter((s) => s.submittedAt).sort((a, b) => (b.submittedAt ?? 0) - (a.submittedAt ?? 0));
  const approved = submitted.filter((s) => s.status === "approved");
  const exportCsv = () => downloadCsv(`study-${study.id}-approved.csv`, [
    ["submission_id", "participant_id", "submitted_at", "time_taken_seconds", ...study.questions.map((q) => q.prompt)],
    ...approved.map((s) => [s.id.split("_")[1], s.participantId, new Date(s.submittedAt!).toISOString(), s.timeTakenSeconds, ...study.questions.map((q) => s.answers[q.id])]),
  ]);

  return (
    <div className="space-y-4">
      <Link className="text-sm text-brand-600 underline" href="/dashboard/researcher">All studies</Link>
      <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-bold">{study.title}</h1><Badge value={study.status} /></div>
      {study.status === "pending_funding" && <Notice tone="warn">Awaiting a deposit of {inr(study.totalBudget)}. Quote study ID {study.id} when you pay.</Notice>}
      {study.refundDue ? <Notice>Unspent funds of {inr(study.refundDue)} are due back to you.</Notice> : null}
      <div className="card space-y-2">
        <p className="text-sm">{study.approvedCount} of {study.totalSpots} approved</p>
        <Progress value={study.approvedCount} max={study.totalSpots} label="Completion" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Awaiting review" value={study.pendingCount} />
        <Stat label="Places held" value={`${study.filledSpots}/${study.totalSpots}`} />
        <Stat label="Total budget" value={inr(study.totalBudget)} hint={`${study.platformFeePercent}% platform fee`} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn-ghost" disabled={!approved.length} onClick={exportCsv}><Download className="size-4" />Export {approved.length} approved to CSV</button>
        {(study.status === "active" || study.status === "pending_funding") && (
          <button className="btn-danger" disabled={close.busy} onClick={() => {
            if (window.confirm(`Close "${study.title}"? Participants can no longer submit and this cannot be undone.`)) close.run(() => api(`studies/${study.id}/close`));
          }}>{study.status === "active" ? "Close study" : "Cancel study"}</button>
        )}
      </div>
      {close.error && <Notice tone="error">{close.error}</Notice>}
      {subs.error && <Notice tone="error">{subs.error}</Notice>}
      {submitted.length === 0 ? <Empty>No submissions yet.</Empty> : submitted.map((s) => <SubmissionCard key={s.id} sub={s} study={study} />)}
    </div>
  );
}

export default function Page() {
  return <Guard role="researcher">{(p) => <Manage profile={p} />}</Guard>;
}
