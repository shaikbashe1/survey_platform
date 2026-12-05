import { z } from "zod";
import { adminDb } from "@/lib/firebaseAdmin";
import { ApiError, body, handle, verifyToken } from "@/lib/server";
import type { UserDoc } from "@/types";

// "admin" is deliberately not accepted here; see scripts/make-admin.mjs.
const schema = z.object({
  name: z.string().trim().min(2).max(80),
  role: z.enum(["participant", "researcher"]),
  organization: z.string().trim().max(120).default(""),
});

export const POST = (req: Request) =>
  handle(async () => {
    const token = await verifyToken(req);
    if (!token.email) throw new ApiError("An email address is required");
    const input = await body(req, schema);
    const ref = adminDb().doc(`users/${token.uid}`);
    await adminDb().runTransaction(async (tx) => {
      if ((await tx.get(ref)).exists) return;
      const user: UserDoc = {
        uid: token.uid, name: input.name, email: token.email!, role: input.role, organization: input.organization,
        createdAt: Date.now(), kycStatus: "not_submitted", upiId: "", demographics: null,
        approvalScore: 100, approvedCount: 0, rejectedCount: 0,
        walletPending: 0, walletAvailable: 0, totalEarned: 0,
        banned: false, fraudFlag: false, pilotUsed: false,
      };
      tx.set(ref, user);
    });
  });
