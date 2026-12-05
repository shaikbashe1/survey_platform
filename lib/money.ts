import { PLATFORM_FEE_PERCENT } from "./constants";

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function studyCost(participants: number, reward: number, pilot: boolean) {
  const feePercent = pilot ? 0 : PLATFORM_FEE_PERCENT;
  const pool = round2(participants * reward);
  const commission = round2((pool * feePercent) / 100);
  return { feePercent, pool, commission, total: round2(pool + commission) };
}

/** Smoothed so one early rejection does not drop a new participant to 0%. Starts at 100. */
export function approvalScore(approved: number, rejected: number) {
  return Math.round((100 * (approved + 10)) / (approved + rejected + 10));
}

export const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n || 0);

export const hourlyRate = (reward: number, minutes: number) => Math.round((reward * 60) / Math.max(1, minutes));

/** Submissions faster than this are flagged as speeding. */
export const minSeconds = (estimatedMinutes: number) => Math.max(10, Math.round(estimatedMinutes * 60 * 0.33));
