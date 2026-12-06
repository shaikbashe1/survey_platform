"use client";
import { useState } from "react";
import Guard from "@/components/Guard";
import Navbar, { type TabId } from "@/components/participant/Navbar";
import ProfileForm from "@/components/participant/ProfileForm";
import StudiesWorkspace from "@/components/participant/StudiesWorkspace";
import Wallet from "@/components/participant/Wallet";
import { Badge, Empty, Notice } from "@/components/ui";
import { useDocs } from "@/lib/client";
import { inr } from "@/lib/money";
import type { Submission, UserDoc } from "@/types";

function Page({ profile }: { profile: UserDoc }) {
  const subs = useDocs<Submission>("submissions", { participantId: profile.uid });
  const [tab, setTab] = useState<TabId>(profile.demographics ? "studies" : "about");
  const mine = subs.data.filter((s) => s.status !== "started" && s.status !== "expired").sort((a, b) => (b.submittedAt ?? 0) - (a.submittedAt ?? 0));

  return (
    <div className="min-h-dvh bg-[#F4F6F9]">
      <Navbar profile={profile} tab={tab} onTab={setTab} />
      {subs.error && <Notice tone="error">{subs.error}</Notice>}
      {tab === "studies" && <StudiesWorkspace profile={profile} submissions={subs.data} onAbout={() => setTab("about")} />}
      {tab !== "studies" && (
        <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-8">
          {tab === "about" && <ProfileForm profile={profile} />}
          {tab === "wallet" && <Wallet profile={profile} submissions={mine} />}
          {tab === "submissions" && (
            <div className="card overflow-x-auto">
              <h1 className="mb-3 text-xl font-bold">Submissions</h1>
              {mine.length === 0 ? <Empty>You have not submitted any studies yet.</Empty> : (
                <table className="table">
                  <thead><tr><th>Study</th><th>Reward</th><th>Submitted</th><th>Status</th><th>Note</th></tr></thead>
                  <tbody>
                    {mine.map((s) => (
                      <tr key={s.id}><td>{s.studyTitle}</td><td>{inr(s.rewardAmount)}</td>
                        <td>{s.submittedAt ? new Date(s.submittedAt).toLocaleDateString("en-IN") : "—"}</td>
                        <td><Badge value={s.status} /></td><td>{s.rejectionReason ?? ""}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
          {tab === "messages" && (
            <div className="card"><h1 className="mb-3 text-xl font-bold">Messages</h1><Empty>No messages. Researchers cannot contact you directly, and decisions on your submissions show under Submissions.</Empty></div>
          )}
        </div>
      )}
    </div>
  );
}

export default function Participant() {
  return <Guard role="participant">{(p) => <Page profile={p} />}</Guard>;
}
