import { z } from "zod";
import { adminDb } from "@/lib/firebaseAdmin";
import { ApiError, body, handle, requireUser } from "@/lib/server";
import { MIN_WITHDRAWAL } from "@/lib/constants";
import { round2 } from "@/lib/money";
import type { Payout, UserDoc } from "@/types";

const schema = z.object({ amount: z.number().min(MIN_WITHDRAWAL).max(100000).multipleOf(0.01) });

export const POST = (req: Request) =>
  handle(async () => {
    const { uid } = await requireUser(req, "participant");
    const { amount } = await body(req, schema);
    const db = adminDb();
    await db.runTransaction(async (tx) => {
      const userRef = db.doc(`users/${uid}`);
      const user = (await tx.get(userRef)).data() as UserDoc;
      if (user.kycStatus !== "verified" || !user.upiId) throw new ApiError("Verify your KYC and UPI ID first", 403);
      if (user.fraudFlag) throw new ApiError("Withdrawals are on hold while your account is reviewed", 403);
      if (amount > user.walletAvailable) throw new ApiError("Amount is more than your available balance");
      const ref = db.collection("payouts").doc();
      const payout: Payout = {
        id: ref.id, userId: uid, userName: user.name, upiId: user.upiId, amount,
        status: "requested", transactionRef: "", requestedAt: Date.now(),
      };
      tx.set(ref, payout);
      tx.update(userRef, { walletAvailable: round2(user.walletAvailable - amount) });
    });
  });
