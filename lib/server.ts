import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { adminAuth, adminDb } from "./firebaseAdmin";
import type { Role, Transaction, TransactionType, UserDoc } from "@/types";
import type { Transaction as Tx } from "firebase-admin/firestore";

export class ApiError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export async function verifyToken(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new ApiError("Sign in required", 401);
  try {
    return await adminAuth().verifyIdToken(token);
  } catch {
    throw new ApiError("Your session has expired. Sign in again.", 401);
  }
}

export async function requireUser(req: Request, ...roles: Role[]): Promise<UserDoc> {
  const { uid } = await verifyToken(req);
  const snap = await adminDb().doc(`users/${uid}`).get();
  const user = snap.data() as UserDoc | undefined;
  if (!user) throw new ApiError("Account profile not found", 403);
  if (user.banned) throw new ApiError("This account is suspended", 403);
  if (roles.length && !roles.includes(user.role)) throw new ApiError("You do not have access to this action", 403);
  return user;
}

export async function body<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new ApiError(`${issue.path.join(".") || "request"}: ${issue.message}`);
  }
  return parsed.data;
}

export async function handle(fn: () => Promise<unknown>) {
  try {
    return NextResponse.json((await fn()) ?? { ok: true });
  } catch (e) {
    if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
  }
}

/** Firestore document ids must not contain "/". */
export function docId(id: string) {
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(id)) throw new ApiError("Invalid id", 404);
  return id;
}

export function ledger(tx: Tx, type: TransactionType, amount: number, referenceId: string) {
  const ref = adminDb().collection("transactions").doc();
  const entry: Transaction = { id: ref.id, type, amount, referenceId, createdAt: Date.now() };
  tx.set(ref, entry);
}
