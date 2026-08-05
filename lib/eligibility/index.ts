import type { ClassYear, EligibilityConfidence, EligibilityStatus, OpportunityInput, SearchProfileValues } from "@/lib/domain";
import { CLASS_YEARS } from "@/lib/domain";
import { cleanText } from "@/lib/normalization/parsers";
import { DEFAULT_SEARCH_PROFILE } from "@/lib/search-profile/defaults";
import { evaluateProgramEligibility, isProgramOpportunity } from "@/lib/eligibility/program";

const UNDERGRAD_CLASS_YEARS: ClassYear[] = ["Freshman", "Sophomore", "Junior", "Senior"];
type VerifiableOpportunity = OpportunityInput & { isActive?: boolean; missingCheckCount?: number; dateDiscovered?: Date; lastVerified?: Date };

export type EligibilityEvaluation = {
  status: EligibilityStatus;
  confidence: EligibilityConfidence;
  reasons: string[];
  hardReasons: string[];
  eligibleClassYears: ClassYear[];
  graduationYears: number[];
  dateWarnings: string[];
  verificationStatus: string;
  verificationConfidence: EligibilityConfidence;
};

export function evaluateEligibility(input: OpportunityInput, now = new Date(), profile: SearchProfileValues = DEFAULT_SEARCH_PROFILE): EligibilityEvaluation {
  if (isProgramOpportunity(input)) {
    const program = evaluateProgramEligibility(input, profile, now);
    const status = program.status === "eligible" ? "Eligible" : program.status === "likely_eligible" ? "Likely eligible" : program.status === "uncertain" ? "Eligibility unclear" : "Not eligible";
    const confidence = program.confidence >= 0.85 ? "High" : program.confidence >= 0.65 ? "Medium" : "Low";
    const hardReasons = program.status === "ineligible" ? program.reasons : [];
    const graduationYears = input.eligibleGraduationYears ?? [];
    const eligibleClassYears = input.educationLevels?.includes("undergraduate") ? UNDERGRAD_CLASS_YEARS : [];
    return {
      status,
      confidence,
      reasons: [...program.reasons, ...program.missingInformation].slice(0, 8),
      hardReasons,
      eligibleClassYears,
      graduationYears,
      dateWarnings: [],
      verificationStatus: input.programApplicationState === "open" || input.programApplicationState === "rolling" ? "Appears open" : "Needs review",
      verificationConfidence: input.parserConfidence && input.parserConfidence >= 0.8 ? "High" : "Medium",
    };
  }
  const title = cleanText(input.position).toLowerCase();
  const text = `${input.position} ${input.location ?? ""} ${input.description} ${input.eligibility ?? ""} ${input.requiredGraduationYear ?? ""} ${input.requiredMajor ?? ""}`.toLowerCase();
  const clean = cleanText(text).toLowerCase();
  const hardReasons: string[] = [];
  const reasons: string[] = [];
  const eligibleClassYears = inferEligibleClassYears(input, clean);
  const graduationYears = parseGraduationYears(input.requiredGraduationYear, clean);
  const graduationReviewRequired = graduationYears.includes(2028) && !graduationYears.includes(profile.expectedGraduationYear);
  const dateWarnings = detectDateWarnings(input, now);
  const currentClass = profile.currentClassYear;

  if (input.deadline && input.deadline < now) hardReasons.push("Application deadline has passed");
  if (profile.currentUndergraduate && /\b(ph\.?d|doctoral|doctorate|graduate students? only|master'?s students? only|mba students? only|jd candidates?|law students?|medical students?|md students?)\b/.test(clean)) hardReasons.push("Requires graduate, PhD, JD, MD, or MBA enrollment");
  if (profile.currentUndergraduate && /\b(?:must|requires?|currently)\s+(?:be\s+)?(?:enrolled in|pursuing)\s+(?:a |an )?(?:ph\.?d|doctoral|doctorate|master'?s|mba|jd|md)\b/.test(clean)) hardReasons.push("Requires graduate, PhD, JD, MD, or MBA enrollment");
  if (profile.currentUndergraduate && /\b(?:completed|earned|hold|possess|have)\s+(?:a |an )?bachelor'?s degree\b|\bbachelor'?s degree (?:is )?required before (?:the )?start\b/.test(clean)) hardReasons.push("Requires a completed bachelor’s degree");
  if (/\b(bar admission|active law license|medical license|rn license|registered nurse license|board certified)\b/.test(clean)) hardReasons.push("Requires a professional legal or medical license");
  if (/\b(veterans? only|military veterans?|transitioning service members?|service members? only|exclusively for (?:u\.?s\.? )?military veterans?|cohort is exclusively for (?:u\.?s\.? )?military veterans?)\b/.test(clean) && !profile.veteran) hardReasons.push("Requires veteran or military status");
  if (/\b(active security clearance|active (?:secret|top secret|ts\/sci)|existing clearance|required clearance)\b/.test(clean) && !profile.securityClearance) hardReasons.push("Requires an active security clearance");
  if (/\b(?:u\.?s\.? citizen|us citizen|citizenship required|must be a citizen)\b/.test(clean) && !profile.usCitizen) hardReasons.push("Requires U.S. citizenship");
  if (/\b(no visa sponsorship|unable to sponsor|must be authorized to work|work authorization required)\b/.test(clean) && !profile.usWorkAuthorized) hardReasons.push("Requires current work authorization");
  if (profile.currentUndergraduate && (/\b(new grad(?:uate)?|recent grad(?:uate)?|university graduate)\b/.test(title) || (!isStudentOpportunity(input, clean) && /\b(new grad(?:uate)?|recent grad(?:uate)?|university graduate|entry[- ]level)\b/.test(clean)))) hardReasons.push("Targets new graduates rather than current undergraduate applicants");
  if (/\b(?:[3-9]|\d{2,})\+?\s+years?\s+(?:of\s+)?(?:professional|industry|commercial) experience\b|\bstaff engineer\b|\bprincipal engineer\b/.test(clean)) hardReasons.push("Requires several years of professional experience");
  if (isForeignOnly(clean, input.remoteStatus)) hardReasons.push("Geographic eligibility is outside the search profile");
  if (eligibleClassYears.length > 0 && UNDERGRAD_CLASS_YEARS.includes(currentClass) && !eligibleClassYears.includes(currentClass)) hardReasons.push(`Open to ${formatClassYears(eligibleClassYears)}, not ${currentClass}`);
  if (graduationYears.length > 0 && profile.expectedGraduationYear && !graduationYears.includes(profile.expectedGraduationYear) && !graduationReviewRequired) hardReasons.push(`Requires graduation in ${formatYears(graduationYears)}`);
  if (/\b(final|last) internship before graduat(?:e|ing|ion)\b/.test(clean) && input.programYear && input.programYear < profile.expectedGraduationYear - 1 && !graduationReviewRequired) hardReasons.push("Must be the final internship before graduation");
  if (profile.currentClassYear === "Freshman" && /\b(previous|prior|past)\s+internship experience\b|\b(?:one|1)\+?\s+previous internships?\b/.test(clean)) hardReasons.push("Requires previous internship experience");

  if (eligibleClassYears.length > 0) reasons.push(`Eligible years: ${formatClassYears(eligibleClassYears)}`);
  if (graduationYears.length > 0) reasons.push(`Graduation years: ${formatYears(graduationYears)}`);
  if (/\b(open to all undergraduates|all undergraduate class years|freshmen?, sophomores?, juniors?,? and seniors?|first[- ]years? through seniors?)\b/.test(clean)) reasons.push("Open to all undergraduate class years");
  if (profile.usWorkAuthorized && /\b(no visa sponsorship|must be authorized to work|work authorization required)\b/.test(clean)) reasons.push("Work authorization requirement appears compatible");
  if (!graduationYears.length) reasons.push("Graduation years not specified");
  if (!eligibleClassYears.length) reasons.push("Class-year eligibility not specified");

  const uniqueHardReasons = [...new Set(hardReasons)];
  const verification = evaluateVerification(input, clean, now);
  if (uniqueHardReasons.length) {
    return { status: "Not eligible", confidence: "High", reasons: [...uniqueHardReasons, ...dedupe(reasons)].slice(0, 8), hardReasons: uniqueHardReasons, eligibleClassYears, graduationYears, dateWarnings, ...verification };
  }
  if (dateWarnings.length) {
    return { status: "Eligibility unclear", confidence: "Low", reasons: [...dateWarnings, ...dedupe(reasons)].slice(0, 8), hardReasons: [], eligibleClassYears, graduationYears, dateWarnings, ...verification };
  }
  if (graduationReviewRequired) {
    return { status: "Eligibility unclear", confidence: "Low", reasons: dedupe(reasons).slice(0, 8), hardReasons: [], eligibleClassYears, graduationYears, dateWarnings, ...verification };
  }
  if (eligibleClassYears.includes(currentClass) || graduationYears.includes(profile.expectedGraduationYear) || /\b(open to all undergraduates|all undergraduate class years)\b/.test(clean)) {
    return { status: "Eligible", confidence: "High", reasons: dedupe(reasons).slice(0, 8), hardReasons: [], eligibleClassYears, graduationYears, dateWarnings, ...verification };
  }
  return { status: "Eligibility unclear", confidence: "Low", reasons: dedupe(reasons).slice(0, 8), hardReasons: [], eligibleClassYears, graduationYears, dateWarnings, ...verification };
}

export function eligibilityRank(status: EligibilityStatus) {
  if (status === "Eligible") return 0;
  if (status === "Likely eligible") return -2;
  if (status === "Eligibility unclear") return -5;
  return -100;
}

export function formatClassYears(years: ClassYear[]) {
  const undergradOnly = years.length === 4 && UNDERGRAD_CLASS_YEARS.every((year) => years.includes(year));
  return undergradOnly ? "Freshman–Senior" : years.join(", ");
}

function inferEligibleClassYears(input: OpportunityInput, text: string): ClassYear[] {
  const years = new Set<ClassYear>();
  if (input.freshmanEligible) years.add("Freshman");
  if (input.sophomoreEligible) years.add("Sophomore");
  if (/\b(open to all undergraduates|all undergraduate class years|all class years|any class year|first[- ]years? through seniors?|freshmen?, sophomores?, juniors?,? and seniors?)\b/.test(text)) UNDERGRAD_CLASS_YEARS.forEach((year) => years.add(year));
  if (/\b(freshm[ae]n|first[- ]years?)\b/.test(text)) years.add("Freshman");
  if (/\b(sophomores?|second[- ]years?)\b/.test(text)) years.add("Sophomore");
  if (/\b(juniors?|third[- ]years?)\b/.test(text)) years.add("Junior");
  if (/\b(seniors?|fourth[- ]years?)\b/.test(text)) years.add("Senior");
  if (/\bgraduate students?\b/.test(text)) years.add("Graduate");
  if (/\brecent graduates?\b|\bnew graduates?\b/.test(text)) years.add("Recent graduate");
  return CLASS_YEARS.filter((year) => years.has(year));
}

function parseGraduationYears(requiredGraduationYear: string | null | undefined, text: string) {
  const scopedText = `${requiredGraduationYear ?? ""} ${text.split(/(?<=[.!?])\s+/).filter((sentence) => /\b(class of|graduat(?:e|es|ed|ing|ion)|expected grad|degree completion|completion date)\b/.test(sentence)).join(" ")}`;
  return [...new Set([...scopedText.matchAll(/\b(20(?:2[6-9]|3[0-5]))\b/g)].map((match) => Number(match[1])))].sort();
}

function detectDateWarnings(input: VerifiableOpportunity, now: Date) {
  const title = cleanText(input.position).toLowerCase();
  const body = cleanText(input.description).toLowerCase();
  const warnings: string[] = [];
  const titleTerms = extractTermYears(title);
  const bodyTerms = extractTermYears(body);
  if (input.datePosted && input.dateDiscovered && input.datePosted > input.dateDiscovered) warnings.push("Date posted is after discovery; verify the employer posting date.");
  if (titleTerms.length && bodyTerms.length && bodyTerms.some((term) => !titleTerms.includes(term))) warnings.push("Conflicting dates detected. Confirm on the employer’s page.");
  const dateRanges = [...body.matchAll(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(?:through|to|-)\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(20\d{2})\b/g)].map((match) => `${match[1]}-${match[2]}-${match[3]}`);
  if (new Set(dateRanges).size > 1) warnings.push("Multiple different date ranges detected.");
  if ([...body.matchAll(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(?:through|to|-)\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(20\d{2})\b/g)].some((match) => Number(match[3]) < now.getFullYear())) warnings.push("Start date appears to be in the past.");
  return dedupe(warnings);
}

function extractTermYears(text: string) {
  return [...text.matchAll(/\b(fall|winter|spring|summer)\s+(20\d{2})\b/g)].map((match) => `${match[1]} ${match[2]}`);
}

function evaluateVerification(input: VerifiableOpportunity, text: string, now: Date) {
  const closed = /\b(applications? closed|no longer accepting|position has been filled|job is no longer available)\b/.test(text);
  const deadlinePassed = Boolean(input.deadline && input.deadline < now);
  if (closed || deadlinePassed || input.isActive === false) return { verificationStatus: "Needs review", verificationConfidence: "Low" as const };
  if (input.applyUrl && input.isActive === true && input.lastVerified && now.getTime() - input.lastVerified.getTime() <= 14 * 86_400_000 && (input.missingCheckCount ?? 0) === 0) return { verificationStatus: "Verified open", verificationConfidence: "High" as const };
  if (input.applyUrl && (input.missingCheckCount ?? 0) === 0) return { verificationStatus: "Appears open", verificationConfidence: "Medium" as const };
  return { verificationStatus: "Page accessible", verificationConfidence: "Medium" as const };
}

function isStudentOpportunity(input: OpportunityInput, text: string) {
  return /\b(intern|internship|externship|co-?op|student|undergraduate|campus|university program|fellowship)\b/.test(text)
    || ["Internship", "Externship", "Co-op", "University Program", "Fellowship"].includes(input.opportunityType ?? "");
}

function isForeignOnly(text: string, remoteStatus: OpportunityInput["remoteStatus"]) {
  return /\b(uk only|united kingdom only|poland only|polish university|must be enrolled at a polish university|europe only|eu only|authorized to work in the uk|right to work in the uk)\b/.test(text)
    || (/\b(united kingdom|london|poland|warsaw|krakow|europe|india|singapore|australia)\b/.test(text) && remoteStatus !== "Remote");
}

function formatYears(years: number[]) {
  if (years.length <= 2) return years.join(" or ");
  return `${years.slice(0, -1).join(", ")}, or ${years.at(-1)}`;
}

function dedupe(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}
