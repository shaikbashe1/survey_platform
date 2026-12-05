"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { firebaseConfigured } from "@/lib/firebase";
import type { Role, UserDoc } from "@/types";
import { useAuth } from "./AuthProvider";
import { Loading, Notice } from "./ui";

/** Client-side routing only. Real enforcement is in firestore.rules and the API routes. */
export default function Guard({ role, children }: { role: Role; children: (profile: UserDoc) => React.ReactNode }) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (loading || !firebaseConfigured) return;
    if (!user || !profile) router.replace("/auth");
    else if (profile.role !== role) router.replace(`/dashboard/${profile.role}`);
  }, [loading, user, profile, role, router]);

  if (!firebaseConfigured)
    return <Notice tone="warn">Firebase is not configured. Add the variables from <code>.env.example</code> and restart.</Notice>;
  if (profile?.banned) return <Notice tone="error">This account is suspended. Contact support to appeal.</Notice>;
  if (loading || !profile || profile.role !== role) return <Loading />;
  return <>{children(profile)}</>;
}
