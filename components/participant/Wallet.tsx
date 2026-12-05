"use client";
import { useState } from "react";
import { Badge, Empty, Notice, Stat } from "@/components/ui";
import { api, useAction, useDocs } from "@/lib/client";
import { MIN_WITHDRAWAL } from "@/lib/constants";
import { inr } from "@/lib/money";
import type { Payout, Submission, UserDoc } from "@/types";

export default function Wallet({ profile, submissions }: { profile: UserDoc; submissions: Submission[] }) {
  const payouts = useDocs<Payout>("payouts", { userId: profile.uid });
  const [amount, setAmount] = useState("");
  const { busy, error, run } = useAction();
  const available = profile.walletAvailable;
  const blocked =
    profile.kycStatus !== "verified" ? "Withdrawals unlock after KYC verification."
    : available < MIN_WITHDRAWAL ? `You can withdraw once your available balance reaches ${inr(MIN_WITHDRAWAL)}.` : "";

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Pending balance" value={inr(profile.walletPending)} hint="Awaiting researcher approval" />
        <Stat label="Available balance" value={inr(available)} />
        <Stat label="Total earned" value={inr(profile.totalEarned)} />
      </div>

      <form className="card flex flex-wrap items-end gap-3" onSubmit={(e) => {
        e.preventDefault();
        run(async () => { await api("payouts", { amount: amount === "" ? available : Number(amount) }); setAmount(""); });
      }}>
        <label className="block"><span className="label">Amount (₹)</span>
          <input className="input" type="number" step="0.01" min={MIN_WITHDRAWAL} max={available} disabled={Boolean(blocked)}
            value={amount} placeholder={String(available)} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <button className="btn-primary" disabled={busy || Boolean(blocked)}>Withdraw via UPI</button>
        <p className="w-full text-sm text-slate-600">{blocked || `Paid to ${profile.upiId} after processing.`}</p>
        {error && <Notice tone="error">{error}</Notice>}
      </form>

      <div className="card overflow-x-auto">
        <h2 className="mb-2 font-semibold">Withdrawals</h2>
        {payouts.error && <Notice tone="error">{payouts.error}</Notice>}
        {payouts.data.length === 0 ? <Empty>No withdrawals yet.</Empty> : (
          <table className="table">
            <thead><tr><th>Requested</th><th>Amount</th><th>UPI ID</th><th>Status</th><th>Reference</th></tr></thead>
            <tbody>
              {[...payouts.data].sort((a, b) => b.requestedAt - a.requestedAt).map((p) => (
                <tr key={p.id}><td>{new Date(p.requestedAt).toLocaleDateString("en-IN")}</td><td>{inr(p.amount)}</td><td>{p.upiId}</td><td><Badge value={p.status} /></td><td>{p.transactionRef || "—"}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card overflow-x-auto">
        <h2 className="mb-2 font-semibold">Study history</h2>
        {submissions.length === 0 ? <Empty>Studies you take will appear here.</Empty> : (
          <table className="table">
            <thead><tr><th>Study</th><th>Reward</th><th>Status</th><th>Note</th></tr></thead>
            <tbody>
              {[...submissions].sort((a, b) => b.startedAt - a.startedAt).map((s) => (
                <tr key={s.id}><td>{s.studyTitle}</td><td>{inr(s.rewardAmount)}</td><td><Badge value={s.status} /></td><td>{s.rejectionReason ?? ""}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
