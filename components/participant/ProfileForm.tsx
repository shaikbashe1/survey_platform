"use client";
import { useState } from "react";
import { Badge, Chips, Notice } from "@/components/ui";
import { api, useAction } from "@/lib/client";
import { DEVICES, EDUCATION, GENDERS, LANGUAGES, OCCUPATIONS, STATES } from "@/lib/constants";
import type { UserDoc } from "@/types";

function Select({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <label className="block"><span className="label">{label}</span>
      <select className="input" required value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="" disabled>Select</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
const plain = (list: string[]) => list.map((v) => ({ value: v, label: v }));

export default function ProfileForm({ profile }: { profile: UserDoc }) {
  const d = profile.demographics;
  const [f, setF] = useState({
    age: String(d?.age ?? ""), gender: String(d?.gender ?? ""), city: d?.city ?? "", state: d?.state ?? "",
    cityTier: String(d?.cityTier ?? ""), nativeLanguage: d?.nativeLanguage ?? "", education: d?.education ?? "",
    occupation: d?.occupation ?? "", deviceType: d?.deviceType ?? "",
  });
  const [languages, setLanguages] = useState<string[]>(d?.languages ?? []);
  const [kyc, setKyc] = useState({ idType: String(profile.kyc?.idType ?? "PAN"), idLast4: profile.kyc?.idLast4 ?? "", upiId: profile.upiId });
  const [saved, setSaved] = useState(false);
  const demo = useAction();
  const verify = useAction();
  const set = (k: keyof typeof f) => (v: string) => { setSaved(false); setF({ ...f, [k]: v }); };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <form className="card space-y-4" onSubmit={(e) => {
        e.preventDefault();
        demo.run(async () => {
          if (!languages.length) throw new Error("Pick at least one language you are fluent in.");
          await api("participant/profile", { ...f, age: Number(f.age), cityTier: Number(f.cityTier), languages });
          setSaved(true);
        });
      }}>
        <h2 className="font-semibold">1. Demographic screener</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="label">Age</span>
            <input className="input" type="number" min={18} max={100} required value={f.age} onChange={(e) => set("age")(e.target.value)} />
          </label>
          <Select label="Gender" value={f.gender} onChange={set("gender")} options={GENDERS} />
          <label className="block"><span className="label">City</span>
            <input className="input" required minLength={2} value={f.city} onChange={(e) => set("city")(e.target.value)} />
          </label>
          <Select label="State / UT" value={f.state} onChange={set("state")} options={plain(STATES)} />
          <Select label="City tier" value={f.cityTier} onChange={set("cityTier")} options={[1, 2, 3].map((t) => ({ value: String(t), label: `Tier ${t}` }))} />
          <Select label="Native language" value={f.nativeLanguage} onChange={set("nativeLanguage")} options={plain(LANGUAGES)} />
          <Select label="Education" value={f.education} onChange={set("education")} options={plain(EDUCATION)} />
          <Select label="Occupation" value={f.occupation} onChange={set("occupation")} options={plain(OCCUPATIONS)} />
          <Select label="Main device" value={f.deviceType} onChange={set("deviceType")} options={plain(DEVICES)} />
        </div>
        <Chips legend="Fluent languages" options={plain(LANGUAGES)} value={languages} onChange={setLanguages} />
        {demo.error && <Notice tone="error">{demo.error}</Notice>}
        {saved && <Notice tone="success">Profile saved.</Notice>}
        <button className="btn-primary" disabled={demo.busy}>Save profile</button>
      </form>

      <form className="card space-y-4" onSubmit={(e) => {
        e.preventDefault();
        verify.run(() => api("participant/kyc", kyc));
      }}>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">2. KYC and UPI payout setup</h2>
          <Badge value={profile.kycStatus} />
        </div>
        <p className="text-sm text-slate-600">We store only the last 4 characters of your ID. An admin reviews each request. Changing these details restarts the review.</p>
        <label className="block"><span className="label">ID document</span>
          <select className="input" value={kyc.idType} onChange={(e) => setKyc({ ...kyc, idType: e.target.value })}>
            <option value="PAN">PAN</option><option value="AADHAAR">Aadhaar</option>
          </select>
        </label>
        <label className="block"><span className="label">Last 4 characters</span>
          <input className="input uppercase" required maxLength={4} minLength={4} value={kyc.idLast4} onChange={(e) => setKyc({ ...kyc, idLast4: e.target.value })} />
        </label>
        <label className="block"><span className="label">UPI ID</span>
          <input className="input" required placeholder="name@upi" value={kyc.upiId} onChange={(e) => setKyc({ ...kyc, upiId: e.target.value })} />
        </label>
        {verify.error && <Notice tone="error">{verify.error}</Notice>}
        <button className="btn-primary" disabled={verify.busy}>Send for verification</button>
      </form>
    </div>
  );
}
