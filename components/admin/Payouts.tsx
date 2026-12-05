"use client";
import { useState } from "react";
import { Badge, Empty, Notice, Stat } from "@/components/ui";
import { api, useAction } from "@/lib/client";
import { inr } from "@/lib/money";
import type { Payout, Transaction, UserDoc } from "@/types";

function QueueRow({ payout, user }: { payout: Payout; user?: UserDoc }) {
  const [ref, setRef] = useState("");
  const { busy, error, run } = useAction();
  const settle = (payload: object) => run(() => api("admin/payout", { payoutId: payout.id, ...payload }));
  return (
    <tr>
      <td>{payout.userName}{user?.fraudFlag && <> <Badge value="flagged" /></>}{user?.banned && <> <Badge value="banned" /></>}</td>
      <td className="font-mono">{payout.upiId}</td>
      <td>{inr(payout.amount)}</td>
      <td>{user ? `${user.approvalScore}%` : "—"}</td>
      <td>
        <input aria-label={`UPI reference for ${payout.userName}`} className="input min-w-40" placeholder="UTR number" value={ref} onChange={(e) => setRef(e.target.value)} />
        {error && <p role="alert" className="mt-1 text-red-700">{error}</p>}
      </td>
      <td><div className="flex gap-1">
        <button className="btn-primary whitespace-nowrap" disabled={busy || ref.trim().length < 6} onClick={() => settle({ action: "paid", transactionRef: ref })}>Mark Paid</button>
        <button className="btn-danger whitespace-nowrap" disabled={busy} onClick={() => {
          if (window.confirm(`Mark ${inr(payout.amount)} to ${payout.upiId} as failed? The money returns to the participant's wallet.`)) settle({ action: "failed" });
        }}>Mark Failed</button>
      </div></td>
    </tr>
  );
}

export default function Payouts({ payouts, users, transactions, escrow }: { payouts: Payout[]; users: UserDoc[]; transactions: Transaction[]; escrow: number }) {
  const total = (s: Payout["status"]) => payouts.filter((p) => p.status === s).reduce((t, p) => t + p.amount, 0);
  const queue = payouts.filter((p) => p.status === "requested").sort((a, b) => a.requestedAt - b.requestedAt);
  const settled = payouts.filter((p) => p.status !== "requested").sort((a, b) => (b.processedAt ?? 0) - (a.processedAt ?? 0));
  const when = (t?: number) => (t ? new Date(t).toLocaleString("en-IN") : "");
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Escrow / held funds" value={inr(escrow)} hint="Unspent deposits on active studies" />
        <Stat label="Pending withdrawals" value={inr(total("requested"))} />
        <Stat label="Completed UPI payouts" value={inr(total("processed"))} />
      </div>
      <Notice tone="warn">Send each payment from your own UPI or bank app first, then record its reference here. These buttons do not move money.</Notice>
      <div className="card overflow-x-auto">
        <h2 className="mb-2 font-semibold">Payout queue</h2>
        {queue.length === 0 ? <Empty>No withdrawals waiting.</Empty> : (
          <table className="table">
            <thead><tr><th>Participant</th><th>UPI ID</th><th>Amount</th><th>Approval</th><th>Transaction reference</th><th>Action</th></tr></thead>
            <tbody>{queue.map((p) => <QueueRow key={p.id} payout={p} user={users.find((u) => u.uid === p.userId)} />)}</tbody>
          </table>
        )}
      </div>
      <div className="card max-h-96 overflow-auto">
        <h2 className="mb-2 font-semibold">Settled payouts</h2>
        <table className="table">
          <thead><tr><th>Participant</th><th>Amount</th><th>Status</th><th>Reference</th><th>Date</th></tr></thead>
          <tbody>{settled.map((p) => <tr key={p.id}><td>{p.userName}</td><td>{inr(p.amount)}</td><td><Badge value={p.status} /></td><td>{p.transactionRef || "—"}</td><td>{when(p.processedAt)}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="card max-h-96 overflow-auto">
        <h2 className="mb-2 font-semibold">Financial ledger</h2>
        <table className="table">
          <thead><tr><th>Date</th><th>Type</th><th>Amount</th><th>Reference</th></tr></thead>
          <tbody>{[...transactions].sort((a, b) => b.createdAt - a.createdAt).map((t) => <tr key={t.id}><td>{when(t.createdAt)}</td><td><Badge value={t.type} /></td><td>{inr(t.amount)}</td><td className="font-mono text-xs">{t.referenceId}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
