import { randomInt } from "node:crypto";
import { z } from "zod";
import { adminDb } from "@/lib/firebaseAdmin";
import { ApiError, body, handle, requireUser } from "@/lib/server";
import { ATTENTION_ID, LIKERT, RATING } from "@/lib/constants";
import { studyCost } from "@/lib/money";
import type { Question, Study, UserDoc } from "@/types";

const schema = z.object({
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().min(20).max(2000),
  category: z.enum(["ai_rlhf", "consumer", "ux", "regional_language"]),
  estimatedMinutes: z.number().int().min(1).max(120),
  highQualityOnly: z.boolean(),
  usePilot: z.boolean(),
  totalSpots: z.number().int().min(1).max(5000),
  rewardPerUser: z.number().int().min(1).max(10000),
  targetFilters: z
    .object({
      states: z.array(z.string()).max(40),
      cityTiers: z.array(z.union([z.literal(1), z.literal(2), z.literal(3)])),
      minAge: z.number().int().min(18).max(100),
      maxAge: z.number().int().min(18).max(100),
      genders: z.array(z.enum(["female", "male", "non_binary", "prefer_not_to_say"])),
      languages: z.array(z.string()).max(20),
    })
    .refine((f) => f.minAge <= f.maxAge, "Minimum age exceeds maximum age"),
  questions: z
    .array(
      z.object({
        type: z.enum(["mcq", "text", "rating", "likert"]),
        prompt: z.string().trim().min(3).max(2000),
        options: z.array(z.string().trim().min(1).max(200)).max(10).optional(),
      }),
    )
    .min(1)
    .max(30),
});

export const POST = (req: Request) =>
  handle(async () => {
    const { uid } = await requireUser(req, "researcher");
    const input = await body(req, schema);

    const questions: Question[] = input.questions.map((q, i) => {
      const base = { id: `q${i + 1}`, type: q.type, prompt: q.prompt };
      if (q.type === "text") return base;
      if (q.type === "likert") return { ...base, options: LIKERT };
      if (q.type === "rating") return { ...base, options: RATING };
      const options = [...new Set(q.options ?? [])];
      if (options.length < 2) throw new ApiError(`Question ${i + 1} needs at least two different options`);
      return { ...base, options };
    });

    // The server owns the attention check; the expected answer lives outside the study document.
    const answer = LIKERT[randomInt(LIKERT.length)];
    questions.splice(Math.ceil(questions.length / 2), 0, {
      id: ATTENTION_ID,
      type: "likert",
      prompt: `Select '${answer}' to confirm you are reading carefully.`,
      options: LIKERT,
    });

    const db = adminDb();
    const ref = db.collection("studies").doc();
    await db.runTransaction(async (tx) => {
      const userRef = db.doc(`users/${uid}`);
      const user = (await tx.get(userRef)).data() as UserDoc;
      const pilot = input.usePilot && !user.pilotUsed;
      const cost = studyCost(input.totalSpots, input.rewardPerUser, pilot);
      const study: Study = {
        id: ref.id, researcherId: uid, researcherName: user.organization || user.name,
        title: input.title, description: input.description, category: input.category,
        targetFilters: input.targetFilters, questions, estimatedMinutes: input.estimatedMinutes,
        minApprovalScore: input.highQualityOnly ? 95 : 0,
        totalSpots: input.totalSpots, filledSpots: 0, approvedCount: 0, pendingCount: 0,
        rewardPerUser: input.rewardPerUser, platformFeePercent: cost.feePercent, totalBudget: cost.total,
        status: "pending_funding", createdAt: Date.now(),
      };
      tx.set(ref, study);
      tx.set(db.doc(`studyKeys/${ref.id}`), { attentionAnswer: answer });
      if (pilot) tx.update(userRef, { pilotUsed: true });
    });
    return { id: ref.id };
  });
