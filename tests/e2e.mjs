// End-to-end test against the Firebase emulators. Run with: npm run test:e2e
import assert from "node:assert/strict";
import { spawn, execSync } from "node:child_process";
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth } from "firebase/auth";
import { collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, query, setDoc, updateDoc, where, terminate } from "firebase/firestore";
import { initializeApp as adminInit } from "firebase-admin/app";
import { getFirestore as adminFirestore } from "firebase-admin/firestore";

const PROJECT = "demo-survey";
const PORT = 3123;
const BASE = `http://127.0.0.1:${PORT}`;
const env = {
  ...process.env,
  NEXT_PUBLIC_FIREBASE_API_KEY: "demo-key",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: `${PROJECT}.firebaseapp.com`,
  NEXT_PUBLIC_USE_FIREBASE_EMULATOR: "true",
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
};
Object.assign(process.env, env);

adminInit({ projectId: PROJECT });
const admin = adminFirestore();
const clients = [];

async function makeClient(name) {
  const app = initializeApp({ apiKey: "demo-key", projectId: PROJECT }, name);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  const { user } = await createUserWithEmailAndPassword(auth, `${name}@example.test`, "test-only-pass-1");
  clients.push(db);
  const post = async (path, payload = {}) => {
    const res = await fetch(`${BASE}/api/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    return { ...data, result: data.status, status: res.status };
  };
  const ok = async (path, payload) => {
    const r = await post(path, payload);
    assert.equal(r.status, 200, `${path}: ${r.error}`);
    return r;
  };
  return { uid: user.uid, db, post, ok };
}

const read = async (path) => (await admin.doc(path).get()).data();
const denied = (promise) => assert.rejects(promise, (e) => e.code === "permission-denied");
let passed = 0;
async function step(title, fn) {
  await fn();
  passed++;
  console.log(`  ok  ${title}`);
}

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", String(PORT)], { env, stdio: ["ignore", "ignore", "inherit"] });

try {
  for (let i = 0; ; i++) {
    if (await fetch(`${BASE}/api/stats`).then((r) => r.ok).catch(() => false)) break;
    if (i > 120) throw new Error("Server did not start");
    await new Promise((r) => setTimeout(r, 1000));
  }

  const boss = await makeClient("boss");
  const res = await makeClient("researcher");
  const p1 = await makeClient("p1");
  const p2 = await makeClient("p2");

  await step("registration works and cannot create admins", async () => {
    assert.equal((await p1.post("auth/register", { name: "Pat One", role: "admin" })).status, 400);
    await boss.ok("auth/register", { name: "Boss", role: "researcher" });
    await admin.doc(`users/${boss.uid}`).update({ role: "admin" });
    await res.ok("auth/register", { name: "Rhea", role: "researcher", organization: "Test Lab" });
    await p1.ok("auth/register", { name: "Pat One", role: "participant" });
    await p2.ok("auth/register", { name: "Pat Two", role: "participant" });
  });

  const demographics = {
    age: 28, gender: "female", city: "Warangal", state: "Telangana", cityTier: 2, nativeLanguage: "Telugu",
    languages: ["Telugu", "English"], education: "Graduate", occupation: "Salaried", deviceType: "Android phone",
  };

  await step("KYC rejects duplicate UPI ids and full ID numbers", async () => {
    await p1.ok("participant/profile", demographics);
    await p2.ok("participant/profile", demographics);
    assert.equal((await p1.post("participant/kyc", { idType: "PAN", idLast4: "ABCDE1234F", upiId: "one@upi" })).status, 400);
    await p1.ok("participant/kyc", { idType: "PAN", idLast4: "234F", upiId: "one@upi" });
    assert.equal((await p2.post("participant/kyc", { idType: "PAN", idLast4: "999Z", upiId: "ONE@upi" })).status, 409);
    await p2.ok("participant/kyc", { idType: "AADHAAR", idLast4: "4321", upiId: "two@upi" });
    assert.equal((await p1.post("admin/kyc", { userId: p1.uid, status: "verified" })).status, 403);
    await boss.ok("admin/kyc", { userId: p1.uid, status: "verified" });
    await boss.ok("admin/kyc", { userId: p2.uid, status: "verified" });
  });

  const study = {
    title: "Telugu response rating", description: "Rate the quality of these model answers in Telugu.", category: "ai_rlhf",
    estimatedMinutes: 1, highQualityOnly: false, usePilot: false, totalSpots: 2, rewardPerUser: 120,
    targetFilters: { states: ["Telangana"], cityTiers: [], minAge: 18, maxAge: 60, genders: [], languages: ["Telugu"] },
    questions: [{ type: "mcq", prompt: "Which answer is better?", options: ["A", "B"] }, { type: "text", prompt: "Explain why." }],
  };
  let id, key;

  await step("study creation prices the 25% fee and hides the answer key", async () => {
    ({ id } = await res.ok("studies", study));
    const saved = await read(`studies/${id}`);
    assert.equal(saved.totalBudget, 300);
    assert.equal(saved.status, "pending_funding");
    assert.equal(saved.questions.length, 3);
    assert.ok(!("attentionAnswer" in saved));
    key = (await read(`studyKeys/${id}`)).attentionAnswer;
    assert.equal((await p1.post(`studies/${id}/start`)).status, 404);
    await boss.ok("admin/study", { studyId: id });
  });

  await step("security rules block tampering and cross-user reads", async () => {
    await denied(updateDoc(doc(p1.db, "users", p1.uid), { walletAvailable: 100000 }));
    await denied(updateDoc(doc(p1.db, "users", p1.uid), { role: "admin" }));
    await denied(setDoc(doc(p1.db, "payouts", "forged"), { userId: p1.uid, amount: 999 }));
    await denied(getDoc(doc(p1.db, "users", p2.uid)));
    await denied(getDoc(doc(p1.db, "studyKeys", id)));
    await denied(getDoc(doc(res.db, "studyKeys", id)));
    await denied(getDocs(collection(res.db, "users")));
    await denied(getDocs(collection(p1.db, "transactions")));
    assert.equal((await getDocs(query(collection(p1.db, "studies"), where("status", "==", "active")))).size, 1);
    assert.equal((await getDocs(collection(boss.db, "users"))).size, 4);
  });

  const answers = () => ({ q1: "A", q2: "Clearer wording.", attention: key });
  const backdate = (uid) => admin.doc(`submissions/${id}_${uid}`).update({ startedAt: Date.now() - 120_000 });

  await step("speeding is auto-rejected and frees the spot", async () => {
    await p2.ok(`studies/${id}/start`);
    const r = await p2.ok(`studies/${id}/submit`, { answers: answers() });
    assert.equal(r.result, "rejected");
    const sub = await read(`submissions/${id}_${p2.uid}`);
    assert.deepEqual([sub.status, sub.speeding, sub.autoRejected], ["rejected", true, true]);
    assert.equal((await read(`studies/${id}`)).filledSpots, 0);
    assert.equal((await read(`users/${p2.uid}`)).approvalScore, 91);
    assert.equal((await p2.post(`studies/${id}/start`)).status, 409);
  });

  await step("a valid submission is pending and cannot be repeated", async () => {
    await p1.ok(`studies/${id}/start`);
    await backdate(p1.uid);
    await p1.ok(`studies/${id}/submit`, { answers: answers() });
    assert.equal((await p1.post(`studies/${id}/submit`, { answers: answers() })).status, 409);
    assert.equal((await read(`users/${p1.uid}`)).walletPending, 120);
    assert.equal((await res.post(`studies/${id}/close`)).status, 409);
    const own = await getDocs(query(collection(res.db, "submissions"), where("researcherId", "==", res.uid), where("studyId", "==", id)));
    assert.equal(own.size, 2);
  });

  await step("approval moves money exactly once", async () => {
    const path = `submissions/${id}_${p1.uid}/review`;
    assert.equal((await p1.post(path, { action: "approve" })).status, 403);
    const both = await Promise.all([res.post(path, { action: "approve" }), res.post(path, { action: "approve" })]);
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
    const u = await read(`users/${p1.uid}`);
    assert.deepEqual([u.walletPending, u.walletAvailable, u.totalEarned], [0, 120, 120]);
  });

  let payoutId;
  await step("withdrawals enforce the minimum and the balance", async () => {
    assert.equal((await p1.post("payouts", { amount: 99 })).status, 400);
    assert.equal((await p1.post("payouts", { amount: 121 })).status, 400);
    const both = await Promise.all([p1.post("payouts", { amount: 120 }), p1.post("payouts", { amount: 120 })]);
    assert.equal(both.filter((r) => r.status === 200).length, 1);
    assert.equal((await read(`users/${p1.uid}`)).walletAvailable, 0);
    payoutId = (await admin.collection("payouts").get()).docs[0].id;
  });

  await step("admin settles a payout once and the ledger balances", async () => {
    const paid = { payoutId, action: "paid", transactionRef: "TESTUTR0001" };
    assert.equal((await res.post("admin/payout", paid)).status, 403);
    await boss.ok("admin/payout", paid);
    assert.equal((await boss.post("admin/payout", paid)).status, 409);
    const totals = {};
    (await admin.collection("transactions").get()).forEach((d) => (totals[d.data().type] = (totals[d.data().type] ?? 0) + d.data().amount));
    assert.deepEqual(totals, { study_funding: 300, participant_reward: 120, platform_commission: 30, upi_withdrawal: 120 });
  });

  await step("closing records the unspent refund", async () => {
    await res.ok(`studies/${id}/close`);
    assert.equal((await read(`studies/${id}`)).refundDue, 150);
    const stats = await (await fetch(`${BASE}/api/stats`)).json();
    assert.deepEqual(stats, { verifiedUsers: 2, studiesCompleted: 1, payoutsDisbursed: 120 });
  });

  await step("the free pilot can be used only once", async () => {
    const a = await res.ok("studies", { ...study, usePilot: true });
    const b = await res.ok("studies", { ...study, usePilot: true });
    assert.equal((await read(`studies/${a.id}`)).platformFeePercent, 0);
    assert.equal((await read(`studies/${b.id}`)).platformFeePercent, 25);
  });

  await step("banned users lose API and data access", async () => {
    await boss.ok("admin/user", { userId: p2.uid, banned: true });
    assert.equal((await p2.post("participant/profile", demographics)).status, 403);
    await denied(getDocs(query(collection(p2.db, "studies"), where("status", "==", "active"))));
  });

  console.log(`\n${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await Promise.all(clients.map((db) => terminate(db)));
  if (process.platform === "win32") {
    try { execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: "ignore" }); } catch {}
  } else server.kill();
  setTimeout(() => process.exit(), 500);
}
