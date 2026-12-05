"use client";
import { useState } from "react";
import { Badge, Empty, Notice } from "@/components/ui";
import { api, useAction } from "@/lib/client";
import type { Submission, UserDoc } from "@/types";

export default function Users({ users, submissions }: { users: UserDoc[]; submissions: Submission[] }) {
  const [filter, setFilter] = useState("pending");
  const { busy, error, run } = useAction();
  const rows = users.filter((u) => u.role === "participant" && (!filter || u.kycStatus === filter)).sort((a, b) => b.createdAt - a.createdAt);
  return (
    <div className="space-y-3">
      <label className="block max-w-xs"><span className="label">KYC status</span>
        <select className="input" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All participants</option><option value="pending">Pending</option><option value="verified">Verified</option>
          <option value="rejected">Rejected</option><option value="not_submitted">Not submitted</option>
        </select>
      </label>
      {error && <Notice tone="error">{error}</Notice>}
      {rows.length === 0 ? <Empty>No participants match this filter.</Empty> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Participant</th><th>Demographics</th><th>ID / UPI</th><th>Score</th><th>Submissions</th><th>KYC</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map((u) => {
                const d = u.demographics;
                const noKyc = busy || u.kycStatus === "not_submitted";
                return (
                  <tr key={u.uid}>
                    <td>{u.name}<br /><span className="text-slate-500">{u.email}</span></td>
                    <td><div className="flex max-w-56 flex-wrap gap-1">
                      {d ? [`${d.age}y`, d.gender, `${d.city}, ${d.state}`, `Tier ${d.cityTier}`, ...d.languages].map((t, i) => <Badge key={i} value={t} />) : "—"}
                    </div></td>
                    <td>{u.kyc ? `${u.kyc.idType} ••${u.kyc.idLast4}` : "—"}<br />{u.upiId}</td>
                    <td>{u.approvalScore}%</td>
                    <td>{submissions.filter((s) => s.participantId === u.uid && s.submittedAt).length}</td>
                    <td><Badge value={u.kycStatus} />{u.fraudFlag && <> <Badge value="flagged" /></>}{u.banned && <> <Badge value="banned" /></>}</td>
                    <td><div className="flex min-w-56 flex-wrap gap-1">
                      <button className="btn-ghost" disabled={noKyc || u.kycStatus === "verified"} onClick={() => run(() => api("admin/kyc", { userId: u.uid, status: "verified" }))}>Approve KYC</button>
                      <button className="btn-ghost" disabled={noKyc || u.kycStatus === "rejected"} onClick={() => run(() => api("admin/kyc", { userId: u.uid, status: "rejected" }))}>Reject KYC</button>
                      <button className="btn-ghost" disabled={busy} onClick={() => run(() => api("admin/user", { userId: u.uid, fraudFlag: !u.fraudFlag }))}>{u.fraudFlag ? "Clear flag" : "Flag fraud"}</button>
                      <button className="btn-danger" disabled={busy} onClick={() => {
                        if (window.confirm(`${u.banned ? "Unban" : "Ban"} ${u.name} (${u.email})?`)) run(() => api("admin/user", { userId: u.uid, banned: !u.banned }));
                      }}>{u.banned ? "Unban" : "Ban"}</button>
                    </div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
