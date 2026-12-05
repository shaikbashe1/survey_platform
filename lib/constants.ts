import type { StudyCategory, Gender } from "@/types";

export const PLATFORM_FEE_PERCENT = 25;
export const MIN_WITHDRAWAL = 100;
export const HIGH_QUALITY_SCORE = 95;
/** A started but unsubmitted study releases its spot after this long. */
export const RESERVATION_MS = 60 * 60 * 1000;
export const ATTENTION_ID = "attention";
export const LIKERT = ["Strongly Disagree", "Disagree", "Neutral", "Agree", "Strongly Agree"];
export const RATING = ["1", "2", "3", "4", "5"];
export const LANGUAGES = ["English", "Hindi", "Telugu", "Tamil", "Kannada", "Malayalam", "Marathi", "Bengali", "Gujarati", "Punjabi", "Odia", "Urdu", "Assamese"];
export const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh",
  "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir",
  "Ladakh", "Lakshadweep", "Puducherry",
];
export const GENDERS: { value: Gender; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "non_binary", label: "Non-binary" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];
export const CATEGORIES: Record<StudyCategory, string> = {
  ai_rlhf: "AI / RLHF Evaluation",
  consumer: "Consumer Survey",
  ux: "App UX Testing",
  regional_language: "Regional Language Data",
};
export const EDUCATION = ["Below Class 10", "Class 10", "Class 12", "Diploma", "Graduate", "Postgraduate", "Doctorate"];
export const OCCUPATIONS = ["Student", "Salaried", "Self-employed", "Business owner", "Homemaker", "Unemployed", "Retired", "Other"];
export const DEVICES = ["Android phone", "iPhone", "Laptop / Desktop", "Tablet"];
export const UPI_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9]{1,63}$/;
