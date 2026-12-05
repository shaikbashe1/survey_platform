import type { Study, UserDoc } from "@/types";

/** Returns why a participant cannot take a study, or null when eligible. */
export function ineligibleReason(user: UserDoc, study: Study): string | null {
  const d = user.demographics;
  if (!d) return "Complete your demographic profile";
  const f = study.targetFilters;
  if (d.age < f.minAge || d.age > f.maxAge) return "Age outside the target range";
  if (f.states.length && !f.states.includes(d.state)) return "State not targeted";
  if (f.cityTiers.length && !f.cityTiers.includes(d.cityTier)) return "City tier not targeted";
  if (f.genders.length && !f.genders.includes(d.gender)) return "Gender not targeted";
  if (f.languages.length && !f.languages.some((l) => d.languages.includes(l) || d.nativeLanguage === l))
    return "Language requirement not met";
  return null;
}
