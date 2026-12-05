import { z } from "zod";
import { adminDb } from "@/lib/firebaseAdmin";
import { ApiError, body, docId, handle, requireUser } from "@/lib/server";

const schema = z.object({ userId: z.string(), status: z.enum(["verified", "rejected"]) });

export const POST = (req: Request) =>
  handle(async () => {
    await requireUser(req, "admin");
    const { userId, status } = await body(req, schema);
    const ref = adminDb().doc(`users/${docId(userId)}`);
    await adminDb().runTransaction(async (tx) => {
      const user = (await tx.get(ref)).data();
      if (!user || user.role !== "participant") throw new ApiError("Participant not found", 404);
      if (user.kycStatus === "not_submitted") throw new ApiError("This participant has not submitted KYC", 409);
      tx.update(ref, { kycStatus: status });
    });
  });
