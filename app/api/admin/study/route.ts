import { z } from "zod";
import { adminDb } from "@/lib/firebaseAdmin";
import { ApiError, body, docId, handle, ledger, requireUser } from "@/lib/server";
import type { Study } from "@/types";

/** Confirms that the researcher's deposit arrived, then opens the study. */
const schema = z.object({ studyId: z.string() });

export const POST = (req: Request) =>
  handle(async () => {
    await requireUser(req, "admin");
    const { studyId } = await body(req, schema);
    const db = adminDb();
    await db.runTransaction(async (tx) => {
      const ref = db.doc(`studies/${docId(studyId)}`);
      const study = (await tx.get(ref)).data() as Study | undefined;
      if (!study) throw new ApiError("Study not found", 404);
      if (study.status !== "pending_funding") throw new ApiError("This study is not awaiting funding", 409);
      tx.update(ref, { status: "active", fundedAt: Date.now() });
      ledger(tx, "study_funding", study.totalBudget, study.id);
    });
  });
