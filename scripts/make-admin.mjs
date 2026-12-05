// Usage: npm run make-admin -- someone@example.com   (the account must already be registered)
import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const email = process.argv[2];
if (!email) throw new Error("Pass the account email: npm run make-admin -- you@example.com");

const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
if (process.env.FIRESTORE_EMULATOR_HOST) {
  initializeApp({ projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID });
} else {
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY is not set in .env.local");
  initializeApp({ credential: cert(JSON.parse(raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8"))) });
}

const user = await getAuth().getUserByEmail(email);
await getFirestore().doc(`users/${user.uid}`).update({ role: "admin" });
console.log(`${email} is now an admin.`);
