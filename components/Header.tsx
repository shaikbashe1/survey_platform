"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { LogOut, ShieldCheck } from "lucide-react";
import { firebase } from "@/lib/firebase";
import { useAuth } from "./AuthProvider";

export default function Header() {
  const { user, profile } = useAuth();
  const router = useRouter();
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex items-center gap-2 font-bold text-brand-900">
          <ShieldCheck className="size-5 text-brand-600" /> Remote Gen AI
        </Link>
        <nav className="flex items-center gap-2">
          {user ? (
            <>
              {profile && <Link className="btn-ghost" href={`/dashboard/${profile.role}`}>Dashboard</Link>}
              <button className="btn-ghost" onClick={() => signOut(firebase().auth).then(() => router.push("/"))}>
                <LogOut className="size-4" /> <span className="max-sm:sr-only">Sign out</span>
              </button>
            </>
          ) : (
            <Link className="btn-ghost" href="/auth">Sign in</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
