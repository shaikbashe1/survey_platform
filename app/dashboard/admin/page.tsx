"use client";
import { useState } from "react";
import Guard from "@/components/Guard";
import Bars from "@/components/admin/Bars";
import Payouts from "@/components/admin/Payouts";
import Users from "@/components/admin/Users";
import { Badge, Empty, Loading, Notice, Stat } from "@/components/ui";
import { api, useAction, useDocs } from "@/lib/client";
import { inr, round2 } from "@/lib/money";
import type { Payout, Study, Submission, Transaction, UserDoc } from "@/types";

const spent = (s: Study) => s.approvedCount * s.rewardPerUser * (1 + s.platformFeePercent / 100);
const sum = <T,>(list: T[], f: (x: T) => number) => round2(list.reduce((t, x) => t + f(x), 0));

function Dashboard() {
  const users = useDocs<UserDoc>("users");
  const studies = useDocs<Study>("studies");
  const subs = useDocs<Submission>("submissions");
  const payouts = useDocs<Payout>("payouts");
  const txns = useDocs<Transaction>("transactions");
  const [tab, setTab] = useState("overview");
  const fund = useAction();
  const all = [users, studies, subs, payouts, txns];
  if (all.some((q) => q.loading)) return <Loading />;

  const money = (type: Transaction["type"]) => sum(txns.data.filter((t) => t.type === type), (t) => t.amount);
  const role = (r: string) => users.data.filter((u) => u.role === r);
  const status = (v: Study["status"]) => studies.data.filter((s) => s.status === v);
  const escrow = sum(status("active"), (s) => s.totalBudget - spent(s));
  const awaiting = status("pending_funding");
  const refunds = studies.data.filter((s) => s.refundDue);
  const count = (f: (s: Submission) => boolean) => subs.data.filter(f).length;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Admin control center</h1>
      {all.map((q, i) => q.error && <Notice key={i} tone="error">{q.error}</Notice>)}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Registered users" value={users.data.length} hint={`${role("participant").length} participants · ${role("researcher").length} researchers`} />
        <Stat label="Active studies" value={status("active").length} hint={`${status("completed").length} completed`} />
        <Stat label="GMV (deposits)" value={inr(money("study_funding"))} />
        <Stat label="Payouts disbursed" value={inr(money("upi_withdrawal"))} />
        <Stat label="Net commission" value={inr(money("platform_commission"))} />
      </div>
      <nav className="flex flex-wrap gap-2">
        {[["overview", "Analytics"], ["funding", `Study funding (${awaiting.length})`], ["users", "Users & KYC"], ["payouts", "Payouts & ledger"]].map(([k, l]) => (
          <button key={k} aria-pressed={tab === k} className={tab === k ? "btn-primary" : "btn-ghost"} onClick={() => setTab(k)}>{l}</button>
        ))}
      </nav>

      {tab === "overview" && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Bars title="Participation funnel" rows={[
              ["Started", subs.data.length],
              ["Submitted", count((s) => Boolean(s.submittedAt))],
              ["Approved", count((s) => s.status === "approved")],
              ["Auto-rejected: attention check", count((s) => s.autoRejected && !s.passedAttentionCheck)],
              ["Auto-rejected: speeding only", count((s) => s.autoRejected && s.passedAttentionCheck)],
              ["Rejected by researcher", count((s) => s.status === "rejected" && !s.autoRejected)],
            ]} />
            <Bars title="Money flow" format={inr} rows={[
              ["Deposits", money("study_funding")], ["Participant rewards", money("participant_reward")],
              ["Commission", money("platform_commission")], ["UPI withdrawals", money("upi_withdrawal")],
            ]} />
          </div>
          <div className="card overflow-x-auto">
            <h2 className="mb-2 font-semibold">Researchers</h2>
            {role("researcher").length === 0 ? <Empty>No researchers yet.</Empty> : (
              <table className="table">
                <thead><tr><th>Organization / name</th><th>Studies</th><th>Participants recruited</th><th>Total spend</th><th>Commission</th><th>Pilot offer</th></tr></thead>
                <tbody>
                  {role("researcher").map((r) => {
                    const own = studies.data.filter((s) => s.researcherId === r.uid);
                    const recruited = new Set(subs.data.filter((s) => s.researcherId === r.uid && (s.status === "approved" || s.status === "pending")).map((s) => s.participantId)).size;
                    return (
                      <tr key={r.uid}>
                        <td>{r.organization || r.name}<br /><span className="text-slate-500">{r.email}</span></td>
                        <td>{own.length}</td><td>{recruited}</td>
                        <td>{inr(sum(own, spent))}</td>
                        <td>{inr(sum(own, (s) => (s.approvedCount * s.rewardPerUser * s.platformFeePercent) / 100))}</td>
                        <td><Badge value={r.pilotUsed ? "used" : "available"} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {tab === "funding" && (
        <div className="space-y-3">
          {fund.error && <Notice tone="error">{fund.error}</Notice>}
          {awaiting.length === 0 && <Empty>No studies are awaiting a deposit.</Empty>}
          {awaiting.map((s) => (
            <div key={s.id} className="card flex flex-wrap items-center justify-between gap-3">
              <div><p className="font-semibold">{s.title}</p><p className="text-sm text-slate-600">{s.researcherName} · {inr(s.totalBudget)} · ID {s.id}</p></div>
              <button className="btn-primary" disabled={fund.busy} onClick={() => {
                if (window.confirm(`Confirm that ${inr(s.totalBudget)} was received for "${s.title}"? The study goes live immediately.`)) fund.run(() => api("admin/study", { studyId: s.id }));
              }}>Confirm deposit and activate</button>
            </div>
          ))}
          {refunds.length > 0 && (
            <div className="card"><h2 className="font-semibold">Refunds due to researchers</h2>
              <ul className="text-sm">{refunds.map((s) => <li key={s.id}>{s.researcherName}: {inr(s.refundDue!)} for {s.title}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      {tab === "users" && <Users users={users.data} submissions={subs.data} />}
      {tab === "payouts" && <Payouts payouts={payouts.data} users={users.data} transactions={txns.data} escrow={escrow} />}
    </div>
  );
}

export default function Page() {
  return <Guard role="admin">{() => <Dashboard />}</Guard>;
}
