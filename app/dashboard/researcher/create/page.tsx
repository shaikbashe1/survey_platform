"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import Guard from "@/components/Guard";
import { Chips, Notice } from "@/components/ui";
import { api, useAction } from "@/lib/client";
import { CATEGORIES, GENDERS, LANGUAGES, STATES } from "@/lib/constants";
import { hourlyRate, inr, studyCost } from "@/lib/money";
import type { CityTier, Gender, UserDoc } from "@/types";

const STEPS = ["Details", "Audience", "Questions", "Budget & launch"];
const TYPES = { mcq: "Multiple choice", text: "Open text", rating: "Rating 1-5", likert: "Likert agreement" };
const options = (raw: string) => raw.split("\n").map((o) => o.trim()).filter(Boolean);

function NumberField({ label, value, onChange, min, max }: { label: string; value: string; onChange: (v: string) => void; min: number; max: number }) {
  return (
    <label className="block"><span className="label">{label}</span>
      <input className="input" type="number" required min={min} max={max} step={1} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function Wizard({ profile }: { profile: UserDoc }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [info, setInfo] = useState({ title: "", description: "", category: "ai_rlhf", estimatedMinutes: "5" });
  const [states, setStates] = useState<string[]>([]);
  const [cityTiers, setTiers] = useState<CityTier[]>([]);
  const [genders, setGenders] = useState<Gender[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [age, setAge] = useState({ min: "18", max: "65" });
  const [questions, setQuestions] = useState([{ key: 1, type: "mcq", prompt: "", options: "" }]);
  const [spots, setSpots] = useState("50");
  const [reward, setReward] = useState("40");
  const [pilot, setPilot] = useState(true);
  const [highQuality, setHighQuality] = useState(false);
  const { busy, error, run } = useAction();

  const usePilot = pilot && !profile.pilotUsed;
  const cost = studyCost(Number(spots) || 0, Number(reward) || 0, usePilot);
  const patch = (key: number, change: object) => setQuestions(questions.map((q) => (q.key === key ? { ...q, ...change } : q)));

  function check() {
    if (step === 0) {
      if (info.title.trim().length < 5) throw new Error("Give the study a title of at least 5 characters.");
      if (info.description.trim().length < 20) throw new Error("Describe the study in at least 20 characters.");
    }
    if (step === 1 && Number(age.min) > Number(age.max)) throw new Error("Minimum age is higher than maximum age.");
    if (step === 2) questions.forEach((q, i) => {
      if (q.prompt.trim().length < 3) throw new Error(`Write the prompt for question ${i + 1}.`);
      if (q.type === "mcq" && new Set(options(q.options)).size < 2) throw new Error(`Question ${i + 1} needs two different options, one per line.`);
    });
  }

  const next = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      check();
      if (step < STEPS.length - 1) return setStep(step + 1);
      const { id } = await api<{ id: string }>("studies", {
        ...info, estimatedMinutes: Number(info.estimatedMinutes), totalSpots: Number(spots), rewardPerUser: Number(reward),
        usePilot, highQualityOnly: highQuality,
        targetFilters: { states, cityTiers, genders, languages, minAge: Number(age.min), maxAge: Number(age.max) },
        questions: questions.map((q) => ({ type: q.type, prompt: q.prompt, ...(q.type === "mcq" && { options: options(q.options) }) })),
      });
      router.push(`/dashboard/researcher/study/${id}`);
    });
  };

  return (
    <form onSubmit={next} className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">Create a study</h1>
      <ol className="flex flex-wrap gap-2 text-sm">
        {STEPS.map((s, i) => <li key={s} aria-current={i === step ? "step" : undefined} className={`rounded-full px-3 py-1 ${i === step ? "bg-brand-600 text-white" : "bg-slate-200"}`}>{i + 1}. {s}</li>)}
      </ol>

      {step === 0 && (
        <div className="card space-y-4">
          <label className="block"><span className="label">Study title</span>
            <input className="input" maxLength={120} value={info.title} onChange={(e) => setInfo({ ...info, title: e.target.value })} />
          </label>
          <label className="block"><span className="label">Description and instructions</span>
            <textarea className="input" rows={5} maxLength={2000} value={info.description} onChange={(e) => setInfo({ ...info, description: e.target.value })} />
          </label>
          <label className="block"><span className="label">Category</span>
            <select className="input" value={info.category} onChange={(e) => setInfo({ ...info, category: e.target.value })}>
              {Object.entries(CATEGORIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <NumberField label="Estimated time (minutes)" value={info.estimatedMinutes} onChange={(v) => setInfo({ ...info, estimatedMinutes: v })} min={1} max={120} />
        </div>
      )}

      {step === 1 && (
        <div className="card space-y-4">
          <p className="text-sm text-slate-600">Leave a filter empty to include everyone.</p>
          <label className="block"><span className="label">States (hold Ctrl or Cmd to pick several)</span>
            <select multiple className="input h-40" value={states} onChange={(e) => setStates(Array.from(e.target.selectedOptions, (o) => o.value))}>
              {STATES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          {states.length > 0 && <button type="button" className="btn-ghost" onClick={() => setStates([])}>Clear {states.length} selected</button>}
          <Chips legend="City tier" options={([1, 2, 3] as CityTier[]).map((t) => ({ value: t, label: `Tier ${t}` }))} value={cityTiers} onChange={setTiers} />
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="Minimum age" value={age.min} onChange={(v) => setAge({ ...age, min: v })} min={18} max={100} />
            <NumberField label="Maximum age" value={age.max} onChange={(v) => setAge({ ...age, max: v })} min={18} max={100} />
          </div>
          <Chips legend="Gender" options={GENDERS} value={genders} onChange={setGenders} />
          <Chips legend="Knows any of these languages" options={LANGUAGES.map((v) => ({ value: v, label: v }))} value={languages} onChange={setLanguages} />
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <Notice>An attention check is added automatically in the middle of your questions.</Notice>
          {questions.map((q, i) => (
            <div key={q.key} className="card space-y-3">
              <div className="flex items-end gap-2">
                <label className="flex-1"><span className="label">Question {i + 1} type</span>
                  <select className="input" value={q.type} onChange={(e) => patch(q.key, { type: e.target.value })}>
                    {Object.entries(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <button type="button" className="btn-danger" aria-label={`Remove question ${i + 1}`} title="Remove question" disabled={questions.length === 1}
                  onClick={() => setQuestions(questions.filter((x) => x.key !== q.key))}><Trash2 className="size-4" /></button>
              </div>
              <label className="block"><span className="label">Prompt (paste model responses here for RLHF rating)</span>
                <textarea className="input" rows={3} maxLength={2000} value={q.prompt} onChange={(e) => patch(q.key, { prompt: e.target.value })} />
              </label>
              {q.type === "mcq" && (
                <label className="block"><span className="label">Options, one per line</span>
                  <textarea className="input" rows={4} value={q.options} onChange={(e) => patch(q.key, { options: e.target.value })} />
                </label>
              )}
            </div>
          ))}
          <button type="button" className="btn-ghost" disabled={questions.length >= 30}
            onClick={() => setQuestions([...questions, { key: Math.max(...questions.map((q) => q.key)) + 1, type: "text", prompt: "", options: "" }])}>
            <Plus className="size-4" />Add question
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="card space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="Number of participants (N)" value={spots} onChange={setSpots} min={1} max={5000} />
            <NumberField label="Reward per participant (₹)" value={reward} onChange={setReward} min={1} max={10000} />
          </div>
          <p className="text-sm text-slate-600">Hourly equivalent: {inr(hourlyRate(Number(reward) || 0, Number(info.estimatedMinutes) || 1))}</p>
          <label className="flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" checked={usePilot} disabled={profile.pilotUsed} onChange={(e) => setPilot(e.target.checked)} />
            First Study Free Pilot (0% fee){profile.pilotUsed && " — already used"}
          </label>
          <label className="flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" checked={highQuality} onChange={(e) => setHighQuality(e.target.checked)} />
            Only participants with an approval rating of 95% or higher
          </label>
          <dl className="space-y-1 rounded-lg bg-slate-100 p-4 text-sm tabular-nums">
            <div className="flex justify-between"><dt>Participant pool</dt><dd>{inr(cost.pool)}</dd></div>
            <div className="flex justify-between"><dt>Platform commission ({cost.feePercent}%)</dt><dd>{inr(cost.commission)}</dd></div>
            <div className="flex justify-between border-t border-slate-300 pt-1 text-base font-bold"><dt>Total study cost</dt><dd>{inr(cost.total)}</dd></div>
          </dl>
          <p className="text-sm text-slate-600">The study goes live after our team confirms your deposit.</p>
        </div>
      )}

      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex justify-between">
        <button type="button" className="btn-ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
        <button key={step} className="btn-primary" disabled={busy}>{step === STEPS.length - 1 ? "Launch study" : "Continue"}</button>
      </div>
    </form>
  );
}

export default function Page() {
  return <Guard role="researcher">{(p) => <Wizard profile={p} />}</Guard>;
}
