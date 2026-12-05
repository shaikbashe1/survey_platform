import { z } from "zod";
import { adminDb } from "@/lib/firebaseAdmin";
import { ApiError, body, docId, handle, requireUser } from "@/lib/server";

const schema = z.object({ userId: z.string(), banned: z.boolean().optional(), fraudFlag: z.boolean().optional() });

export const POST = (req: Request) =>
  handle(async () => {
    const admin = await requireUser(req, "admin");
    const { userId, ...changes } = await body(req, schema);
    if (userId === admin.uid) throw new ApiError("You cannot change your own account");
    if (!Object.keys(changes).length) throw new ApiError("Nothing to change");
    await adminDb().doc(`users/${docId(userId)}`).update(changes);
  });
