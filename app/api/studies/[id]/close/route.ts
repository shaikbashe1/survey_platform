import { adminDb } from "@/lib/firebaseAdmin";
import { ApiError, docId, handle, requireUser } from "@/lib/server";
import { round2 } from "@/lib/money";
import type { Study } from "@/types";

export const POST = (req: Request, ctx: { params: Promise<{ id: string }> }) =>
  handle(async () => {
    const user = await requireUser(req, "researcher", "admin");
    const id = docId((await ctx.params).id);
    const db = adminDb();
    await db.runTransaction(async (tx) => {
      const ref = db.doc(`studies/${id}`);
      const study = (await tx.get(ref)).data() as Study | undefined;
      if (!study || (user.role !== "admin" && study.researcherId !== user.uid)) throw new ApiError("Study not found", 404);

      if (study.status === "pending_funding") {
        tx.update(ref, { status: "cancelled" });
        if (study.platformFeePercent === 0) tx.update(db.doc(`users/${study.researcherId}`), { pilotUsed: false });
        return;
      }
      if (study.status !== "active") throw new ApiError("This study is already closed", 409);
      if (study.pendingCount > 0) throw new ApiError("Review all pending submissions before closing", 409);
      const spent = study.approvedCount * study.rewardPerUser * (1 + study.platformFeePercent / 100);
      tx.update(ref, { status: "completed", filledSpots: study.approvedCount, refundDue: round2(study.totalBudget - spent) });
    });
  });
