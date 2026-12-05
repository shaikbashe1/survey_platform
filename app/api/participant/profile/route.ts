import { z } from "zod";
import { adminDb } from "@/lib/firebaseAdmin";
import { body, handle, requireUser } from "@/lib/server";
import { DEVICES, EDUCATION, LANGUAGES, OCCUPATIONS, STATES } from "@/lib/constants";

const schema = z.object({
  age: z.number().int().min(18).max(100),
  gender: z.enum(["female", "male", "non_binary", "prefer_not_to_say"]),
  city: z.string().trim().min(2).max(80),
  state: z.enum(STATES as [string, ...string[]]),
  cityTier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  nativeLanguage: z.enum(LANGUAGES as [string, ...string[]]),
  languages: z.array(z.enum(LANGUAGES as [string, ...string[]])).min(1),
  education: z.enum(EDUCATION as [string, ...string[]]),
  occupation: z.enum(OCCUPATIONS as [string, ...string[]]),
  deviceType: z.enum(DEVICES as [string, ...string[]]),
});

export const POST = (req: Request) =>
  handle(async () => {
    const user = await requireUser(req, "participant");
    const demographics = await body(req, schema);
    await adminDb().doc(`users/${user.uid}`).update({ demographics });
  });
