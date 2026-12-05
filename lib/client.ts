"use client";
import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { firebase } from "./firebase";

export async function api<T = { ok: true }>(path: string, payload?: unknown): Promise<T> {
  const user = firebase().auth.currentUser;
  if (!user) throw new Error("Sign in required");
  const res = await fetch(`/api/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify(payload ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed. Please try again.");
  return data as T;
}

/** Live collection query using equality filters only, so no composite indexes are needed. */
export function useDocs<T>(name: string, filters: Record<string, string> = {}) {
  const key = JSON.stringify(filters);
  const [state, setState] = useState<{ data: T[]; loading: boolean; error: string }>({ data: [], loading: true, error: "" });
  useEffect(() => {
    const clauses = Object.entries(JSON.parse(key) as Record<string, string>).map(([f, v]) => where(f, "==", v));
    return onSnapshot(
      query(collection(firebase().db, name), ...clauses),
      (snap) => setState({ data: snap.docs.map((d) => d.data() as T), loading: false, error: "" }),
      (e) => setState({ data: [], loading: false, error: `Could not load ${name}: ${e.code}. Reload to try again.` }),
    );
  }, [name, key]);
  return state;
}

/** Wraps an async action with busy and error state. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(fn: () => unknown) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}
