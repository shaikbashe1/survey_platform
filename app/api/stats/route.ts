import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { round2 } from "@/lib/money";
import type { PlatformStats } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = adminDb();
    const [verified, completed, paid] = await Promise.all([
      db.collection("users").where("kycStatus", "==", "verified").count().get(),
      db.collection("studies").where("status", "==", "completed").count().get(),
      db.collection("payouts").where("status", "==", "processed").select("amount").get(),
    ]);
    const stats: PlatformStats = {
      verifiedUsers: verified.data().count,
      studiesCompleted: completed.data().count,
      payoutsDisbursed: round2(paid.docs.reduce((sum, d) => sum + d.data().amount, 0)),
    };
    return NextResponse.json(stats, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Stats unavailable" }, { status: 503 });
  }
}
