"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Clock } from "lucide-react";
import Guard from "@/components/Guard";
import { Notice, Progress } from "@/components/ui";
import { api, useAction } from "@/lib/client";
import { inr } from "@/lib/money";
import type { Study, SubmissionStatus } from "@/types";

interface Result { status: SubmissionStatus; passedAttentionCheck: boolean; speeding: boolean }

function Runner({ uid }: { uid: string }) {
  const { id } = useParams<{ id: string }>();
  const [session, setSession] = useState<{ study: Study; startedAt: number } | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const start = useAction();
  const submit = useAction();
  const draftKey = `draft:${uid}:${id}`;

  const begin = () => start.run(async () => {
    const data = await api<{ study: Study; startedAt: number }>(`studies/${id}/start`);
    setAnswers(JSON.parse(localStorage.getItem(draftKey) ?? "{}"));
    setSession(data);
  });

  useEffect(() => {
    if (!session) return;
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - session.startedAt) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [session]);

  const back = <Link className="btn-ghost" href="/dashboard/participant">Back to dashboard</Link>;

  if (result)
    return (
      <div className="card mx-auto max-w-xl space-y-4">
        {result.status === "pending"
          ? <Notice tone="success">Submitted. Your reward is pending researcher approval.</Notice>
          : <Notice tone="error">This submission was rejected automatically: {!result.passedAttentionCheck ? "the attention check was not passed" : "it was completed too quickly"}.</Notice>}
        {back}
      </div>
    );

  if (!session)
    return (
      <div className="card mx-auto max-w-xl space-y-4">
        <h1 className="text-xl font-bold">Before you start</h1>
        <p className="text-sm text-slate-600">
          A timer starts when you press Start and your place is held for at least 60 minutes. Rushed submissions and failed attention checks are rejected and lower your approval rating.
        </p>
        {start.error && <Notice tone="error">{start.error}</Notice>}
        <div className="flex gap-3"><button className="btn-primary" disabled={start.busy} onClick={begin}>Start study</button>{back}</div>
      </div>
    );

  const { study } = session;
  const done = study.questions.filter((q) => answers[q.id]?.trim()).length;
  const set = (qid: string, v: string) => {
    const next = { ...answers, [qid]: v };
    setAnswers(next);
    localStorage.setItem(draftKey, JSON.stringify(next));
  };

  return (
    <form className="mx-auto max-w-2xl space-y-4" onSubmit={(e) => {
      e.preventDefault();
      submit.run(async () => {
        if (done < study.questions.length) throw new Error("Answer every question before submitting.");
        setResult(await api<Result>(`studies/${id}/submit`, { answers }));
        localStorage.removeItem(draftKey);
      });
    }}>
      <div className="card space-y-2">
        <h1 className="text-xl font-bold">{study.title}</h1>
        <p className="whitespace-pre-wrap text-sm text-slate-600">{study.description}</p>
        <p className="flex items-center gap-2 text-sm tabular-nums text-slate-600">
          <Clock className="size-4" /> {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")} · about {study.estimatedMinutes} min · {inr(study.rewardPerUser)}
        </p>
        <Progress value={done} max={study.questions.length} label="Questions answered" />
      </div>
      {study.questions.map((q, i) => (
        <fieldset key={q.id} className="card">
          <legend className="sr-only">Question {i + 1}</legend>
          <p className="mb-3 whitespace-pre-wrap font-medium">{i + 1}. {q.prompt}</p>
          {q.type === "text" ? (
            <textarea aria-label={q.prompt} className="input" rows={4} maxLength={4000} value={answers[q.id] ?? ""} onChange={(e) => set(q.id, e.target.value)} />
          ) : (
            <div className={q.type === "rating" ? "flex gap-2" : "space-y-2"}>
              {q.options?.map((o) => (
                <label key={o} className="flex min-h-10 flex-1 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm has-checked:border-brand-600 has-checked:bg-brand-50">
                  <input type="radio" name={q.id} checked={answers[q.id] === o} onChange={() => set(q.id, o)} />{o}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      ))}
      {submit.error && <Notice tone="error">{submit.error}</Notice>}
      <button className="btn-primary w-full" disabled={submit.busy}>{submit.busy ? "Submitting…" : "Submit answers"}</button>
    </form>
  );
}

export default function Page() {
  return <Guard role="participant">{(p) => <Runner uid={p.uid} />}</Guard>;
}
