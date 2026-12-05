"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { firebase, firebaseConfigured } from "@/lib/firebase";
import type { UserDoc } from "@/types";

interface AuthState { user: User | null; profile: UserDoc | null; loading: boolean }
const Ctx = createContext<AuthState>({ user: null, profile: null, loading: true });
export const useAuth = () => useContext(Ctx);

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, profile: null, loading: firebaseConfigured });
  useEffect(() => {
    if (!firebaseConfigured) return;
    const { auth, db } = firebase();
    let stopProfile = () => {};
    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopProfile();
      if (!user) return setState({ user: null, profile: null, loading: false });
      setState({ user, profile: null, loading: true });
      stopProfile = onSnapshot(
        doc(db, "users", user.uid),
        (snap) => setState({ user, profile: (snap.data() as UserDoc) ?? null, loading: false }),
        () => setState({ user, profile: null, loading: false }),
      );
    });
    return () => { stopProfile(); stopAuth(); };
  }, []);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}
