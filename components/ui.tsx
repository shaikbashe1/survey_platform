import { Loader2 } from "lucide-react";

export const Loading = () => (
  <div className="flex justify-center p-10" role="status">
    <Loader2 className="size-6 animate-spin text-brand-600" /><span className="sr-only">Loading</span>
  </div>
);

const tones = {
  info: "border-brand-100 bg-brand-50 text-brand-900",
  warn: "border-amber-200 bg-amber-50 text-amber-900",
  error: "border-red-200 bg-red-50 text-red-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
};

export const Notice = ({ tone = "info", children }: { tone?: keyof typeof tones; children: React.ReactNode }) => (
  <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border p-3 text-sm ${tones[tone]}`}>{children}</div>
);

export const Stat = ({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) => (
  <div className="card">
    <p className="text-sm text-slate-500">{label}</p>
    <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
    {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
  </div>
);

const good = "bg-emerald-100 text-emerald-800", wait = "bg-amber-100 text-amber-800", bad = "bg-red-100 text-red-800";
const badgeTones: Record<string, string> = {
  verified: good, approved: good, active: good, processed: good,
  pending: wait, requested: wait, pending_funding: wait,
  rejected: bad, failed: bad, banned: bad, flagged: bad,
};

export const Badge = ({ value }: { value: string }) => (
  <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${badgeTones[value] ?? "bg-slate-100 text-slate-700"}`}>
    {value.replace(/_/g, " ")}
  </span>
);

export const Progress = ({ value, max, label }: { value: number; max: number; label: string }) => (
  <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className="h-2 overflow-hidden rounded-full bg-slate-200">
    <div className="h-full bg-brand-600" style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
  </div>
);

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">{children}</div>
);

export function Chips<T extends string | number>({ legend, options, value, onChange }: {
  legend: string; options: { value: T; label: string }[]; value: T[]; onChange: (v: T[]) => void;
}) {
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <button type="button" key={o.value} aria-pressed={on}
              onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
              className={`min-h-9 cursor-pointer rounded-full border px-3 text-sm ${on ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white"}`}>
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
