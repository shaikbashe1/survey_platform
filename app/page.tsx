import Link from "next/link";
import { BadgeCheck, FlaskConical, IndianRupee, Languages, ShieldCheck, Wallet } from "lucide-react";
import LiveStats from "@/components/LiveStats";

const features = [
  { icon: BadgeCheck, title: "ID-verified respondents", text: "Participants pass a reviewed PAN or Aadhaar check with a unique UPI ID before taking a study." },
  { icon: Languages, title: "Regional language data", text: "Target Telugu, Hindi, Tamil and more by state, city tier, age and gender." },
  { icon: ShieldCheck, title: "Built-in fraud checks", text: "Attention checks, speed detection and approval ratings filter out low-effort answers." },
  { icon: Wallet, title: "UPI payouts", text: "Approved rewards move to the participant's wallet and can be withdrawn from ₹100." },
];

const plans = [
  { name: "First pilot study", fee: "0%", note: "You pay only participant rewards.", example: "50 × ₹40 = ₹2,000 total" },
  { name: "Every study after", fee: "25%", note: "Service fee on the participant reward pool.", example: "50 × ₹40 + 25% = ₹2,500 total" },
];

export default function Home() {
  return (
    <div className="space-y-16">
      <section className="mx-auto max-w-3xl pt-6 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-brand-900 sm:text-5xl">
          100% ID-Verified Indian Respondents &amp; Regional Language AI Data with Instant UPI Payouts.
        </h1>
        <p className="mt-5 text-lg text-slate-600">
          Run RLHF evaluations, consumer surveys and UX tests with real people across India. Pay only for work you approve.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3">
          <Link className="btn-primary" href="/auth?role=participant"><IndianRupee className="size-4" /> Join as a Participant (Earn via UPI)</Link>
          <Link className="btn-ghost" href="/auth?role=researcher"><FlaskConical className="size-4" /> Launch a Study (For AI Startups &amp; Researchers)</Link>
        </div>
      </section>

      <LiveStats />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {features.map(({ icon: Icon, title, text }) => (
          <div key={title} className="card">
            <Icon className="size-6 text-brand-600" />
            <h2 className="mt-3 font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">{text}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="pricing">
        <h2 id="pricing" className="text-center text-2xl font-bold">Transparent pricing</h2>
        <div className="mx-auto mt-6 grid max-w-3xl gap-4 sm:grid-cols-2">
          {plans.map((p) => (
            <div key={p.name} className="card text-center">
              <p className="text-sm text-slate-500">{p.name}</p>
              <p className="my-2 text-4xl font-bold text-brand-600">{p.fee}</p>
              <p className="text-sm">{p.note}</p>
              <p className="mt-3 rounded-lg bg-slate-100 p-2 text-sm tabular-nums">{p.example}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
