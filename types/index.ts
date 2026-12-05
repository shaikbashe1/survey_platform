export type Role = "participant" | "researcher" | "admin";
export type KycStatus = "not_submitted" | "pending" | "verified" | "rejected";
export type Gender = "female" | "male" | "non_binary" | "prefer_not_to_say";
export type CityTier = 1 | 2 | 3;

export interface Demographics {
  age: number;
  gender: Gender;
  city: string;
  state: string;
  cityTier: CityTier;
  nativeLanguage: string;
  languages: string[];
  education: string;
  occupation: string;
  deviceType: string;
}

export interface KycDetails {
  idType: "PAN" | "AADHAAR";
  /** Only the last 4 characters are ever stored. */
  idLast4: string;
  submittedAt: number;
}

export interface UserDoc {
  uid: string;
  name: string;
  email: string;
  role: Role;
  createdAt: number;
  kycStatus: KycStatus;
  kyc?: KycDetails;
  upiId: string;
  demographics: Demographics | null;
  approvalScore: number;
  approvedCount: number;
  rejectedCount: number;
  walletPending: number;
  walletAvailable: number;
  totalEarned: number;
  banned: boolean;
  fraudFlag: boolean;
  /** Researchers only: true once the 0% pilot has been consumed. */
  pilotUsed: boolean;
  organization: string;
}

export interface TargetFilters {
  states: string[];
  cityTiers: CityTier[];
  minAge: number;
  maxAge: number;
  genders: Gender[];
  languages: string[];
}

export type QuestionType = "mcq" | "text" | "rating" | "likert";

export interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  options?: string[];
}

export type StudyCategory = "ai_rlhf" | "consumer" | "ux" | "regional_language";
export type StudyStatus = "pending_funding" | "active" | "completed" | "cancelled";

export interface Study {
  id: string;
  researcherId: string;
  researcherName: string;
  title: string;
  description: string;
  category: StudyCategory;
  targetFilters: TargetFilters;
  questions: Question[];
  estimatedMinutes: number;
  minApprovalScore: number;
  totalSpots: number;
  /** Spots held by in-progress, pending and approved submissions. */
  filledSpots: number;
  approvedCount: number;
  pendingCount: number;
  rewardPerUser: number;
  platformFeePercent: number;
  totalBudget: number;
  status: StudyStatus;
  createdAt: number;
  fundedAt?: number;
  /** Funded money not paid out when a study is closed early. */
  refundDue?: number;
}

export type SubmissionStatus = "started" | "expired" | "pending" | "approved" | "rejected";

export interface Submission {
  id: string;
  studyId: string;
  studyTitle: string;
  participantId: string;
  researcherId: string;
  answers: Record<string, string>;
  timeTakenSeconds: number;
  passedAttentionCheck: boolean;
  speeding: boolean;
  autoRejected: boolean;
  status: SubmissionStatus;
  rejectionReason?: string;
  rewardAmount: number;
  startedAt: number;
  submittedAt?: number;
  reviewedAt?: number;
}

export type PayoutStatus = "requested" | "processed" | "failed";

export interface Payout {
  id: string;
  userId: string;
  userName: string;
  upiId: string;
  amount: number;
  status: PayoutStatus;
  transactionRef: string;
  requestedAt: number;
  processedAt?: number;
}

export type TransactionType = "study_funding" | "participant_reward" | "platform_commission" | "upi_withdrawal";

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  referenceId: string;
  createdAt: number;
}

export interface PlatformStats {
  verifiedUsers: number;
  studiesCompleted: number;
  payoutsDisbursed: number;
}
