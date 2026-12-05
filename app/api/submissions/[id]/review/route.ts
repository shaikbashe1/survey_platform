import { z } from "zod";
import { adminDb } from "@/lib/firebaseAdmin";
import { ApiError, body, docId, handle, ledger, requireUser } from "@/lib/server";
import { approvalScore, round2 } from "@/lib/money";
import type { Study, Submission, UserDoc } from "@/types";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve") }),
  z.object({ action: z.literal("reject"), reason: z.string().trim().min(10).max(500) }),
]);

export const POST = (req: Request, ctx: { params: Promise<{ id: string }> }) =>
  handle(async () => {
    const reviewer = await requireUser(req, "researcher", "admin");
    const id = docId((await ctx.params).id);
    const input = await body(req, schema);
    const db = adminDb();

    await db.runTransaction(async (tx) => {
      const subRef = db.doc(`submissions/${id}`);
      const sub = (await tx.get(subRef)).data() as Submission | undefined;
      if (!sub || (reviewer.role !== "admin" && sub.researcherId !== reviewer.uid))
        throw new ApiError("Submission not found", 404);
      if (sub.status !== "pending") throw new ApiError("This submission has already been reviewed", 409);

      const studyRef = db.doc(`studies/${sub.studyId}`);
      const userRef = db.doc(`users/${sub.participantId}`);
      const [studySnap, userSnap] = await Promise.all([tx.get(studyRef), tx.get(userRef)]);
      const study = studySnap.data() as Study;
      const user = userSnap.data() as UserDoc;
      const reward = sub.rewardAmount;
      const pendingCount = Math.max(0, study.pendingCount - 1);
      const walletPending = round2(Math.max(0, user.walletPending - reward));
      const reviewedAt = Date.now();

      if (input.action === "approve") {
        const approved = user.approvedCount + 1;
        tx.update(userRef, {
          walletPending,
          walletAvailable: round2(user.walletAvailable + reward),
          totalEarned: round2(user.totalEarned + reward),
          approvedCount: approved,
          approvalScore: approvalScore(approved, user.rejectedCount),
        });
        const approvedCount = study.approvedCount + 1;
        tx.update(studyRef, { approvedCount, pendingCount, ...(approvedCount >= study.totalSpots && { status: "completed" }) });
        tx.update(subRef, { status: "approved", reviewedAt });
        ledger(tx, "participant_reward", reward, sub.id);
        const commission = round2((reward * study.platformFeePercent) / 100);
        if (commission > 0) ledger(tx, "platform_commission", commission, sub.id);
      } else {
        const rejected = user.rejectedCount + 1;
        tx.update(userRef, { walletPending, rejectedCount: rejected, approvalScore: approvalScore(user.approvedCount, rejected) });
        tx.update(studyRef, { pendingCount, filledSpots: Math.max(0, study.filledSpots - 1) });
        tx.update(subRef, { status: "rejected", rejectionReason: input.reason, reviewedAt });
      }
    });
  });
