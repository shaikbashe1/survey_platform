import { z } from "zod";
import { adminDb } from "@/lib/firebaseAdmin";
import { ApiError, body, docId, handle, requireUser } from "@/lib/server";
import { ATTENTION_ID } from "@/lib/constants";
import { approvalScore, minSeconds, round2 } from "@/lib/money";
import type { Study, Submission, UserDoc } from "@/types";

const schema = z.object({ answers: z.record(z.string(), z.string().trim().min(1).max(4000)) });

export const POST = (req: Request, ctx: { params: Promise<{ id: string }> }) =>
  handle(async () => {
    const { uid } = await requireUser(req, "participant");
    const studyId = docId((await ctx.params).id);
    const { answers } = await body(req, schema);
    const db = adminDb();

    return db.runTransaction(async (tx) => {
      const studyRef = db.doc(`studies/${studyId}`);
      const subRef = db.doc(`submissions/${studyId}_${uid}`);
      const userRef = db.doc(`users/${uid}`);
      const [studySnap, subSnap, userSnap, keySnap] = await Promise.all([
        tx.get(studyRef), tx.get(subRef), tx.get(userRef), tx.get(db.doc(`studyKeys/${studyId}`)),
      ]);
      const study = studySnap.data() as Study | undefined;
      const sub = subSnap.data() as Submission | undefined;
      const user = userSnap.data() as UserDoc;
      if (!study || study.status !== "active") throw new ApiError("This study is no longer open", 409);
      if (!sub) throw new ApiError("Start the study before submitting", 409);
      if (sub.status === "expired") throw new ApiError("Your reserved place expired. Reload to start again.", 409);
      if (sub.status !== "started") throw new ApiError("You have already submitted this study", 409);

      const clean: Record<string, string> = {};
      for (const q of study.questions) {
        const a = answers[q.id];
        if (!a || (q.options && !q.options.includes(a))) throw new ApiError("Answer every question before submitting");
        clean[q.id] = a;
      }

      const submittedAt = Date.now();
      const timeTakenSeconds = Math.round((submittedAt - sub.startedAt) / 1000);
      const passedAttentionCheck = clean[ATTENTION_ID] === keySnap.data()?.attentionAnswer;
      const speeding = timeTakenSeconds < minSeconds(study.estimatedMinutes);
      const autoRejected = !passedAttentionCheck || speeding;

      tx.update(subRef, {
        answers: clean, submittedAt, timeTakenSeconds, passedAttentionCheck, speeding, autoRejected,
        status: autoRejected ? "rejected" : "pending",
        ...(autoRejected && {
          rejectionReason: !passedAttentionCheck ? "Failed the attention check" : "Completed too quickly",
          reviewedAt: submittedAt,
        }),
      });

      if (autoRejected) {
        const rejected = user.rejectedCount + 1;
        tx.update(userRef, { rejectedCount: rejected, approvalScore: approvalScore(user.approvedCount, rejected) });
        tx.update(studyRef, { filledSpots: Math.max(0, study.filledSpots - 1) });
      } else {
        tx.update(userRef, { walletPending: round2(user.walletPending + sub.rewardAmount) });
        tx.update(studyRef, { pendingCount: study.pendingCount + 1 });
      }
      return { status: autoRejected ? "rejected" : "pending", passedAttentionCheck, speeding };
    });
  });
