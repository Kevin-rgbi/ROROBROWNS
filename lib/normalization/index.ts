import type { OpportunityInput } from "@/lib/domain";
import { canonicalizeUrl } from "@/lib/deduplication";
import {
  cleanText,
  extractEligibilitySummary,
  inferOpportunityType,
  inferPaid,
  inferRemoteStatus,
  parseDeadline,
  parseEligibility,
  parseGpa,
  parseGraduationYear,
  parseRequiredMajor,
  parseSemester,
  sanitizeDescription,
} from "@/lib/normalization/parsers";
export {
  DEFAULT_OPPORTUNITY_KEYWORDS,
  DEFAULT_SUBJECT_KEYWORDS,
  DISCOVERY_KEYWORD_GROUPS,
  hasBiomedicalComputingSignal,
  keywordsForGroups,
  matchesDiscoveryGroups,
  matchesKeywords,
} from "@/lib/normalization/keywords";

export function normalizeOpportunity(input: OpportunityInput): OpportunityInput {
  const descriptionText = cleanText(input.description);
  const combined = `${input.position} ${input.location ?? ""} ${input.employmentType ?? ""} ${descriptionText}`;
  const eligibility = parseEligibility(combined);
  const inferredRemoteStatus = inferRemoteStatus(combined);
  const semester = input.semester ?? parseSemester(combined);
  const providedEligibility = input.eligibility ? cleanText(input.eligibility) : "";
  const extractedEligibility = extractEligibilitySummary(`${providedEligibility} ${combined}`);
  const canonicalUrl = canonicalizeUrl(input.canonicalUrl ?? input.applyUrl);
  const applyUrl = canonicalizeUrl(input.applyUrl);
  return {
    ...input,
    company: cleanText(input.company),
    position: cleanText(input.position),
    description: sanitizeDescription(input.description),
    shortDescription: cleanText(input.shortDescription ?? descriptionText).slice(0, 320),
    location: cleanText(input.location ?? "") || "Unspecified",
    remoteStatus: inferredRemoteStatus !== "Unspecified" && (!input.remoteStatus || input.remoteStatus === "Unspecified" || input.remoteStatus === "Remote") ? inferredRemoteStatus : input.remoteStatus ?? inferredRemoteStatus,
    opportunityType: input.opportunityType ?? inferOpportunityType(input.position, `${input.employmentType ?? ""} ${descriptionText}`),
    semester,
    programYear: input.programYear ?? (Number(semester?.match(/20\d{2}/)?.[0] ?? 0) || null),
    requiredGraduationYear: input.requiredGraduationYear ?? parseGraduationYear(combined),
    requiredMajor: input.requiredMajor ? cleanText(input.requiredMajor) : parseRequiredMajor(combined),
    minimumGpa: input.minimumGpa ?? parseGpa(combined),
    eligibility: providedEligibility && providedEligibility.length <= 1_000 ? providedEligibility : extractedEligibility,
    freshmanEligible: input.freshmanEligible ?? eligibility.freshmanEligible,
    sophomoreEligible: input.sophomoreEligible ?? eligibility.sophomoreEligible,
    deadline: input.deadline ?? parseDeadline(combined),
    canonicalUrl,
    applyUrl,
    paid: input.paid ?? inferPaid(combined),
  };
}
