import { z } from "zod";
import { adminDb } from "@/lib/firebaseAdmin";
import { ApiError, body, handle, requireUser } from "@/lib/server";
import { UPI_REGEX } from "@/lib/constants";

// Full PAN / Aadhaar numbers are never accepted or stored.
const schema = z.object({
  idType: z.enum(["PAN", "AADHAAR"]),
  idLast4: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4}$/, "Enter exactly the last 4 characters"),
  upiId: z.string().trim().toLowerCase().regex(UPI_REGEX, "Enter a UPI ID like name@bank"),
});

export const POST = (req: Request) =>
  handle(async () => {
    const { uid } = await requireUser(req, "participant");
    const { idType, idLast4, upiId } = await body(req, schema);
    const db = adminDb();
    await db.runTransaction(async (tx) => {
      const userRef = db.doc(`users/${uid}`);
      const upiRef = db.doc(`upiIndex/${upiId}`);
      const [user, owner] = await Promise.all([tx.get(userRef), tx.get(upiRef)]);
      if (owner.exists && owner.data()!.uid !== uid) throw new ApiError("This UPI ID is linked to another account", 409);
      const previous = user.data()!.upiId as string;
      if (previous && previous !== upiId) tx.delete(db.doc(`upiIndex/${previous}`));
      tx.set(upiRef, { uid });
      tx.update(userRef, { upiId, kycStatus: "pending", kyc: { idType, idLast4, submittedAt: Date.now() } });
    });
  });
