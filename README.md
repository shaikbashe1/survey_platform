# Remote Gen AI

Survey and AI-data platform for Indian respondents. Next.js 16 (App Router), TypeScript, Tailwind 4, Firebase Auth and Cloud Firestore, deployable on Vercel. "Remote Gen AI" is a placeholder name.

## Structure

```
app/
  page.tsx                     landing page
  auth/                        Google and email/password sign-in, role selection
  dashboard/participant/       screener, KYC, study feed, wallet
  dashboard/researcher/        study list, create/ (wizard), study/[id]/ (review, CSV)
  dashboard/admin/             KPIs, funnel, funding, KYC queue, payouts, ledger
  study/[id]/                  survey runner
  api/                         every write in the system (Firebase Admin SDK)
components/                    shared UI, auth provider, role guard, participant/, admin/
lib/                           firebase.ts, firebaseAdmin.ts, server.ts, money, eligibility, CSV
types/index.ts                 Firestore document types
firestore.rules                read-only, role-scoped client access
scripts/make-admin.mjs         promote an account to admin
tests/e2e.mjs                  lifecycle and security tests on the emulators
```

## 1. Create the Firebase project

1. At https://console.firebase.google.com create a project.
2. **Authentication > Sign-in method**: enable **Email/Password** and **Google**.
3. **Firestore Database**: create it in production mode. `asia-south1` (Mumbai) is the natural region.
4. **Project settings > General**: add a Web app and copy its config values.
5. **Project settings > Service accounts**: generate a new private key. Keep the file out of the repository.

## 2. Configure `.env.local`

```powershell
Copy-Item .env.example .env.local
```

Fill in the six `NEXT_PUBLIC_FIREBASE_*` values. Set `FIREBASE_SERVICE_ACCOUNT_KEY` to the service-account JSON on one line, or base64 of the file:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\to\serviceAccount.json"))
```

## 3. Deploy the security rules

Do this before anyone uses the app.

```powershell
npx firebase login
```

```powershell
npx firebase deploy --only firestore --project YOUR_PROJECT_ID
```

## 4. Run locally and create the first admin

Node 22 or newer.

```powershell
npm install
```

```powershell
npm run dev
```

Register an account in the app (either role), then promote it:

```powershell
npm run make-admin -- you@example.com
```

## 5. Deploy to Vercel

1. Push the folder to a Git repository and import it at https://vercel.com/new (framework: Next.js).
2. Add all seven variables from `.env.local` under **Settings > Environment Variables**. Do not add the emulator variables. `FIREBASE_SERVICE_ACCOUNT_KEY` must not have the `NEXT_PUBLIC_` prefix.
3. Set the Node.js version to 22 or newer and deploy. `NEXT_PUBLIC_*` values are baked in at build time, so redeploy after changing them.
4. In Firebase **Authentication > Settings > Authorized domains**, add your Vercel domain, or Google sign-in will fail.

## Testing

Needs Java (for the emulators). No real Firebase project required.

```powershell
npm run typecheck
```

```powershell
npm run test:e2e
```

## How money and quality work

| Step | Effect |
|---|---|
| Researcher creates a study | `pending_funding`. Cost = N x reward, plus 25% (0% for one pilot per researcher account) |
| Admin confirms the deposit | Study goes `active`; `study_funding` recorded |
| Participant starts | Spot reserved; server records the start time. Released after 60 minutes if the study is full |
| Participant submits | Failed attention check or under 33% of the estimated time (10s floor): rejected automatically. Otherwise reward is pending |
| Researcher approves | Pending moves to available; reward and commission recorded |
| Researcher rejects | Reason required; score drops; spot reopens |
| Participant withdraws (min ₹100) | Balance is held in a payout request |
| Admin marks paid / failed | UTR recorded, or the money returns to the wallet |

Approval rating is `(approved + 10) / (approved + rejected + 10)`, so it starts at 100% and one early rejection gives 91%.

## Before launching with real users

This MVP does not do the following:

- **Move money.** There is no payment gateway or payout API. Deposits and UPI payouts happen outside the app and an admin records them. The "Instant UPI Payouts" headline is not true until a payout provider is integrated; change the copy or integrate one.
- **Verify identity.** KYC is a manual approval of an ID type and last 4 characters, and the UPI check is format plus uniqueness. An admin has no document to check, so "100% ID-Verified" needs a real KYC provider.
- **Verify email addresses**, rate-limit requests, or use Firebase App Check.
- **Send notifications** or let participants appeal a rejection.
- **Scale the admin dashboard.** It loads whole collections live; add pagination and server aggregates before a few thousand records.
- **Cover legal duties.** Get advice on the DPDP Act (consent, privacy notice, deletion requests), Aadhaar rules, TDS on participant earnings, GST, and terms of service.

Researchers see only a participant ID, never name, email or UPI ID. Free-text answers can still contain personal data.
