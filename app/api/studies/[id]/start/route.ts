import { adminDb } from "@/lib/firebaseAdmin";
import { ApiError, docId, handle, requireUser } from "@/lib/server";
import { ineligibleReason } from "@/lib/eligibility";
import { RESERVATION_MS } from "@/lib/constants";
import type { Study, Submission } from "@/types";

export const POST = (req: Request, ctx: { params: Promise<{ id: string }> }) =>
  handle(async () => {
    const user = await requireUser(req, "participant");
    const studyId = docId((await ctx.params).id);
    if (user.kycStatus !== "verified") throw new ApiError("Complete KYC verification before taking studies", 403);

    const db = adminDb();
    return db.runTransaction(async (tx) => {
      const studyRef = db.doc(`studies/${studyId}`);
      const subRef = db.doc(`submissions/${studyId}_${user.uid}`);
      const [studySnap, subSnap] = await Promise.all([tx.get(studyRef), tx.get(subRef)]);
      const study = studySnap.data() as Study | undefined;
      if (!study || study.status !== "active") throw new ApiError("This study is not open", 404);

      const existing = subSnap.data() as Submission | undefined;
      if (existing?.status === "started") return { study, startedAt: existing.startedAt };
      if (existing && existing.status !== "expired") throw new ApiError("You have already taken this study", 409);

      const reason = ineligibleReason(user, study);
      if (reason) throw new ApiError(reason, 403);
      if (user.approvalScore < study.minApprovalScore)
        throw new ApiError(`This study needs an approval rating of at least ${study.minApprovalScore}%`, 403);

      let filled = study.filledSpots;
      let stale: FirebaseFirestore.QueryDocumentSnapshot[] = [];
      if (filled >= study.totalSpots) {
        const open = await tx.get(
          db.collection("submissions").where("studyId", "==", studyId).where("status", "==", "started"),
        );
        stale = open.docs.filter((d) => d.data().startedAt < Date.now() - RESERVATION_MS);
        filled -= stale.length;
        if (filled >= study.totalSpots) throw new ApiError("All places are taken right now", 409);
      }
      stale.forEach((d) => tx.update(d.ref, { status: "expired" }));

      const startedAt = Date.now();
      const submission: Submission = {
        id: subRef.id, studyId, studyTitle: study.title, participantId: user.uid, researcherId: study.researcherId,
        answers: {}, timeTakenSeconds: 0, passedAttentionCheck: false, speeding: false, autoRejected: false,
        status: "started", rewardAmount: study.rewardPerUser, startedAt,
      };
      tx.set(subRef, submission);
      tx.update(studyRef, { filledSpots: filled + 1 });
      return { study, startedAt };
    });
  });
