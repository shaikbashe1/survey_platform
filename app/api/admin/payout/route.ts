import { z } from "zod";
import { adminDb } from "@/lib/firebaseAdmin";
import { ApiError, body, docId, handle, ledger, requireUser } from "@/lib/server";
import { round2 } from "@/lib/money";
import type { Payout } from "@/types";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("paid"),
    payoutId: z.string(),
    transactionRef: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{6,40}$/, "Enter the UPI reference (UTR)"),
  }),
  z.object({ action: z.literal("failed"), payoutId: z.string() }),
]);

export const POST = (req: Request) =>
  handle(async () => {
    await requireUser(req, "admin");
    const input = await body(req, schema);
    const db = adminDb();
    await db.runTransaction(async (tx) => {
      const ref = db.doc(`payouts/${docId(input.payoutId)}`);
      const payout = (await tx.get(ref)).data() as Payout | undefined;
      if (!payout) throw new ApiError("Payout not found", 404);
      if (payout.status !== "requested") throw new ApiError("This payout is already settled", 409);

      if (input.action === "paid") {
        const refDoc = db.doc(`payoutRefs/${input.transactionRef}`);
        if ((await tx.get(refDoc)).exists) throw new ApiError("That reference was already used for another payout", 409);
        tx.set(refDoc, { payoutId: payout.id });
        tx.update(ref, { status: "processed", transactionRef: input.transactionRef, processedAt: Date.now() });
        ledger(tx, "upi_withdrawal", payout.amount, payout.id);
      } else {
        const userRef = db.doc(`users/${payout.userId}`);
        const user = (await tx.get(userRef)).data()!;
        tx.update(userRef, { walletAvailable: round2(user.walletAvailable + payout.amount) });
        tx.update(ref, { status: "failed", processedAt: Date.now() });
      }
    });
  });
