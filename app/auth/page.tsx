"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createUserWithEmailAndPassword, GoogleAuthProvider, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut } from "firebase/auth";
import { useAuth } from "@/components/AuthProvider";
import { Loading, Notice } from "@/components/ui";
import { api, useAction } from "@/lib/client";
import { firebase, firebaseConfigured } from "@/lib/firebase";

const friendly: Record<string, string> = {
  "auth/invalid-credential": "That email and password don't match. Try again or reset the password.",
  "auth/email-already-in-use": "An account with this email exists. Sign in instead.",
  "auth/weak-password": "Use a password with at least 6 characters.",
  "auth/popup-closed-by-user": "The Google window was closed before sign-in finished.",
};
const explain = (e: unknown): never => {
  throw new Error(friendly[(e as { code?: string }).code ?? ""] ?? (e as Error).message);
};

function AuthForm() {
  const wanted = useSearchParams().get("role");
  const router = useRouter();
  const { user, profile, loading } = useAuth();
  const [signup, setSignup] = useState(Boolean(wanted));
  const [role, setRole] = useState(wanted === "researcher" ? "researcher" : "participant");
  const [name, setName] = useState("");
  const [organization, setOrganization] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [info, setInfo] = useState("");
  const { busy, error, run } = useAction();

  useEffect(() => {
    if (profile) router.replace(`/dashboard/${profile.role}`);
  }, [profile, router]);

  if (!firebaseConfigured)
    return <Notice tone="warn">Firebase is not configured. Add the variables from <code>.env.example</code> and restart.</Notice>;
  if (loading || profile) return <Loading />;

  const needsProfile = Boolean(user);
  const register = () => api("auth/register", { name: name || firebase().auth.currentUser?.displayName, role, organization });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (needsProfile) return register();
      if (!signup) return signInWithEmailAndPassword(firebase().auth, email, password).catch(explain);
      if (name.trim().length < 2) throw new Error("Enter your full name.");
      await createUserWithEmailAndPassword(firebase().auth, email, password).catch(explain);
      await register();
    });
  };

  return (
    <form onSubmit={submit} className="card mx-auto max-w-md space-y-4">
      <h1 className="text-xl font-bold">{needsProfile ? "Finish setting up your account" : signup ? "Create your account" : "Sign in"}</h1>
      {(needsProfile || signup) && (
        <>
          <fieldset className="grid grid-cols-2 gap-2">
            <legend className="label">I want to</legend>
            {[["participant", "Earn as participant"], ["researcher", "Run studies"]].map(([v, l]) => (
              <button type="button" key={v} aria-pressed={role === v} onClick={() => setRole(v)} className={role === v ? "btn-primary" : "btn-ghost"}>{l}</button>
            ))}
          </fieldset>
          <label className="block"><span className="label">Full name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={user?.displayName ?? ""} required={!user?.displayName} />
          </label>
          {role === "researcher" && (
            <label className="block"><span className="label">Organization (optional)</span>
              <input className="input" value={organization} onChange={(e) => setOrganization(e.target.value)} />
            </label>
          )}
        </>
      )}
      {!needsProfile && (
        <>
          <label className="block"><span className="label">Email</span>
            <input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block"><span className="label">Password</span>
            <input className="input" type="password" autoComplete={signup ? "new-password" : "current-password"} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        </>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {info && <Notice tone="success">{info}</Notice>}
      <button className="btn-primary w-full" disabled={busy}>{needsProfile ? "Save and continue" : signup ? "Create account" : "Sign in"}</button>
      {needsProfile ? (
        <button type="button" className="btn-ghost w-full" onClick={() => signOut(firebase().auth)}>Use a different account</button>
      ) : (
        <>
          <button type="button" className="btn-ghost w-full" disabled={busy}
            onClick={() => run(() => signInWithPopup(firebase().auth, new GoogleAuthProvider()).catch(explain))}>
            Continue with Google
          </button>
          <div className="flex justify-between text-sm">
            <button type="button" className="min-h-10 cursor-pointer text-brand-600 underline" onClick={() => setSignup(!signup)}>
              {signup ? "I already have an account" : "Create an account"}
            </button>
            {!signup && (
              <button type="button" className="min-h-10 cursor-pointer text-brand-600 underline"
                onClick={() => run(async () => {
                  if (!email) throw new Error("Enter your email first.");
                  await sendPasswordResetEmail(firebase().auth, email).catch(explain);
                  setInfo("If that account exists, a reset link is on its way.");
                })}>
                Reset password
              </button>
            )}
          </div>
        </>
      )}
    </form>
  );
}

export default function AuthPage() {
  return <Suspense fallback={<Loading />}><AuthForm /></Suspense>;
}
