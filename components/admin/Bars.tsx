export default function Bars({ title, rows, format = String }: { title: string; rows: [string, number][]; format?: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <div className="card">
      <h2 className="mb-3 font-semibold">{title}</h2>
      <ul className="space-y-2 text-sm">
        {rows.map(([label, value]) => (
          <li key={label}>
            <div className="flex justify-between gap-2"><span>{label}</span><span className="tabular-nums">{format(value)}</span></div>
            <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-brand-600" style={{ width: `${(value / max) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
