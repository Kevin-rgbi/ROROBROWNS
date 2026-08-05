import { createHash } from "node:crypto";
import type { OpportunityInput } from "@/lib/domain";
import { cleanText } from "@/lib/normalization/parsers";
import { createProgramIdentityKey } from "@/lib/programs/identity";

function normalize(value: string | null | undefined) {
  return (value ?? "").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function normalizePosition(value: string) {
  return normalize(value).replace(/\binternships?\b/g, "intern");
}

export function canonicalizeUrl(value: string) {
  const url = new URL(value);
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_|ref$|referrer$|source$|gh_src$|lever-source$)/i.test(key)) url.searchParams.delete(key);
  }
  url.hostname = url.hostname.toLowerCase();
  url.pathname = url.pathname.replace(/\/$/, "");
  url.searchParams.sort();
  return url.toString();
}

export function createDedupeKey(input: Pick<OpportunityInput, "company" | "position" | "location">) {
  return createHash("sha256")
    .update([normalize(input.company), normalize(input.position), normalize(input.location)].join("|"))
    .digest("hex");
}

export function createDedupeKeyV2(
  input: Pick<OpportunityInput, "company" | "position" | "location" | "semester" | "programYear">,
) {
  const term = input.semester ?? (input.programYear ? String(input.programYear) : "");
  const hash = createHash("sha256")
    .update([normalize(input.company), normalizePosition(input.position), normalize(input.location), normalize(term)].join("|"))
    .digest("hex");
  return `v2:${hash}`;
}

export function createOpportunityIdentityKeys(input: OpportunityInput) {
  return {
    canonicalUrl: canonicalizeUrl(input.canonicalUrl ?? input.officialProgramUrl ?? input.applyUrl),
    applicationUrl: canonicalizeUrl(input.officialApplicationUrl ?? input.applyUrl),
    programIdentityKey: input.category && input.category !== "employment" ? createProgramIdentityKey(input) : null,
    versionedDedupeKey: createDedupeKeyV2(input),
    legacyDedupeKey: createDedupeKey(input),
  };
}

export type SourcePreferenceCandidate = {
  sourceName: string;
  sourceUrl: string;
  applyUrl: string;
  canonicalUrl: string;
  sourceType?: OpportunityInput["sourceType"];
  priority: number;
  isOfficial: boolean;
};

export function choosePreferredSource<T extends SourcePreferenceCandidate>(current: T, incoming: T) {
  if (current.sourceName === incoming.sourceName) return incoming;
  if (current.isOfficial !== incoming.isOfficial) return incoming.isOfficial ? incoming : current;
  return incoming.priority > current.priority ? incoming : current;
}

export function preferredSourceFields<T extends SourcePreferenceCandidate>(current: T, incoming: T) {
  const preferred = choosePreferredSource(current, incoming);
  return {
    sourceName: preferred.sourceName,
    sourceUrl: preferred.sourceUrl,
    applyUrl: preferred.applyUrl,
    canonicalUrl: preferred.canonicalUrl,
    ...(preferred.sourceType ? { sourceType: preferred.sourceType } : {}),
  };
}

export function createContentHash(input: OpportunityInput) {
  return createHash("sha256")
    .update(JSON.stringify({
      company: normalize(input.company),
      position: normalizePosition(input.position),
      description: cleanText(input.description).toLowerCase(),
      shortDescription: cleanText(input.shortDescription ?? "").toLowerCase(),
      location: normalize(input.location),
      remoteStatus: input.remoteStatus ?? null,
      employmentType: normalize(input.employmentType),
      opportunityType: input.opportunityType ?? null,
      category: input.category ?? null,
      subtype: input.subtype ?? null,
      semester: normalize(input.semester),
      programYear: input.programYear ?? null,
      requiredGraduationYear: normalize(input.requiredGraduationYear),
      requiredMajor: normalize(input.requiredMajor),
      minimumGpa: input.minimumGpa ?? null,
      eligibility: cleanText(input.eligibility ?? "").toLowerCase(),
      freshmanEligible: input.freshmanEligible ?? false,
      sophomoreEligible: input.sophomoreEligible ?? false,
      deadline: input.deadline?.toISOString() ?? null,
      applicationOpenDate: input.applicationOpenDate?.toISOString() ?? null,
      applicationDeadline: input.applicationDeadline?.toISOString() ?? null,
      priorityDeadline: input.priorityDeadline?.toISOString() ?? null,
      rollingAdmissions: input.rollingAdmissions ?? null,
      programStartDate: input.programStartDate?.toISOString() ?? null,
      programEndDate: input.programEndDate?.toISOString() ?? null,
      commitmentHoursPerWeek: input.commitmentHoursPerWeek ?? null,
      programDurationText: normalize(input.programDurationText),
      stipendAmount: normalize(input.stipendAmount),
      prizeAmount: normalize(input.prizeAmount),
      fundingAmount: normalize(input.fundingAmount),
      applicationFee: normalize(input.applicationFee),
      cohortName: normalize(input.cohortName),
      cohortYear: input.cohortYear ?? null,
      programApplicationState: input.programApplicationState ?? null,
      educationLevels: [...(input.educationLevels ?? [])].sort(),
      eligibleGraduationYears: [...(input.eligibleGraduationYears ?? [])].sort(),
      citizenshipRequirement: normalize(input.citizenshipRequirement),
      geographicRestrictions: [...(input.geographicRestrictions ?? [])].map(normalize).sort(),
      officialApplicationUrl: input.officialApplicationUrl ? canonicalizeUrl(input.officialApplicationUrl) : null,
      datePosted: input.datePosted?.toISOString() ?? null,
      paid: input.paid ?? null,
    }))
    .digest("hex");
}

export function nextStaleState(missingCheckCount: number) {
  const nextCount = missingCheckCount + 1;
  return { missingCheckCount: nextCount, isActive: nextCount < 3 };
}
