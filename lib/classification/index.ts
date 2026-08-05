import type {
  ApplicationStatus,
  ClassYear,
  DuplicateApplicationStatus,
  FinalClassification,
  OpportunityInput,
  RequirementStatus,
  SearchProfileValues,
  StudentFeasibilityStatus,
} from "@/lib/domain";
import { evaluateEligibility } from "@/lib/eligibility";
import { cleanText } from "@/lib/normalization/parsers";
import { hasClosedOpportunitySignal } from "@/lib/opportunity-activity";
import { DEFAULT_SEARCH_PROFILE } from "@/lib/search-profile/defaults";

type AnalyzableOpportunity = OpportunityInput & {
  applicationStatus?: ApplicationStatus;
  dateDiscovered?: Date;
  isActive?: boolean;
  lastVerified?: Date;
  missingCheckCount?: number;
};

export type OpportunityDecision = {
  acceptedGraduationYears: number[];
  technicalEligibility: RequirementStatus;
  graduationYearEligibility: RequirementStatus;
  studentFeasibility: StudentFeasibilityStatus;
  canRemainEnrolledFullTime: boolean | null;
  missingInformation: string[];
  finalClassification: FinalClassification;
  conciseReason: string;
  recommendedNextAction: string;
  expectedStartDate: Date | null;
  expectedEndDate: Date | null;
  expectedApplicationOpenDate: Date | null;
  programDuration: string | null;
  hoursPerWeek: number | null;
  onSiteDaysPerWeek: number | null;
  compensation: string | null;
  housingOrRelocationSupport: string | null;
  requiredDegree: string | null;
  requiredAcademicYear: string | null;
  workAuthorizationRequirements: string | null;
  securityClearanceRequirements: string | null;
  duplicateApplicationStatus: DuplicateApplicationStatus;
  manualReviewNeeded: boolean;
  manualReviewReason: string | null;
};

export const GRADUATION_2028_REVIEW_REASON = "Kevin’s official graduation date is May 2029, although accelerated graduation may be possible.";

const TECHNICAL_SIGNALS = /\b(software|engineer|engineering|artificial intelligence|machine learning|\bai\b|\bml\b|llm|agentic|python|javascript|typescript|full[- ]stack|data engineer|developer tools?|forward deployed|technical product|civic tech|health(?:care)? tech|fintech|biotech|defen[cs]e tech|open[- ]source)\b/i;
const STUDENT_SIGNALS = /\b(intern(?:ship)?|student|undergraduate|freshm[ae]n|sophomore|university program|early identification|exploratory|co-?op|apprentice|fellowship)\b/i;
const FUTURE_SIGNALS = /\b(applications? (?:will|expected to) open|coming soon|future cycle|next cycle|join (?:the )?talent community|notify me|applications? not yet open|recurring program)\b/i;
const FULL_TIME_SIGNALS = /\b(full[- ]time|40\s*hours?\s*(?:a|per)\s*week)\b/i;
const PART_TIME_SIGNALS = /\b(part[- ]time|up to\s*20\s*hours?|(?:10|15|20)\s*hours?\s*(?:a|per)\s*week)\b/i;
const LONG_COMMITMENT_SIGNALS = /\b(one[- ]year|1[- ]year|12[- ]month|year[- ]long|full academic year|gap[- ]year|leave of absence|pause (?:college|school)|must commit (?:to )?(?:one|1) year)\b/i;

export function analyzeOpportunity(input: AnalyzableOpportunity, now = new Date(), profile: SearchProfileValues = DEFAULT_SEARCH_PROFILE): OpportunityDecision {
  const rawText = cleanText(`${input.position}. ${input.description} ${input.eligibility ?? ""}`);
  const text = rawText.toLowerCase();
  const eligibility = evaluateEligibility(input, now, profile);
  const expectedStartDate = input.programStartDate ?? parseLabeledDate(rawText, /\b(?:expected )?(?:internship |program )?start(?:s|ing| date)?\b/i, now) ?? parseDateRange(rawText, now).start;
  const expectedEndDate = input.programEndDate ?? parseLabeledDate(rawText, /\b(?:expected )?(?:internship |program )?end(?:s|ing| date)?\b/i, now) ?? parseDateRange(rawText, now).end;
  const expectedApplicationOpenDate = input.applicationOpenDate ?? parseLabeledDate(rawText, /\bapplications? (?:open|opens|opening|will open|expected to open)\b/i, now);
  const hoursPerWeek = input.commitmentHoursPerWeek ?? parseHoursPerWeek(text);
  const onSiteDaysPerWeek = input.remoteStatus === "Remote" ? 0 : parseOnSiteDays(text);
  const programDuration = input.programDurationText ?? parseProgramDuration(rawText, expectedStartDate, expectedEndDate);
  const compensation = input.stipendAmount ?? input.fundingAmount ?? input.prizeAmount ?? extractSentence(rawText, /\b(?:\$|paid|salary|hourly|compensation|stipend|wage|per hour)\b/i);
  const housingOrRelocationSupport = extractSentence(rawText, /\b(?:housing|relocation|travel assistance|travel reimbursement)\b/i);
  const requiredDegree = extractSentence(rawText, /\b(?:bachelor'?s|master'?s|ph\.?d|doctoral|degree (?:is )?required|pursuing (?:a )?degree)\b/i);
  const requiredAcademicYear = eligibility.eligibleClassYears.length ? eligibility.eligibleClassYears.join(", ") : extractSentence(rawText, /\b(?:freshm[ae]n|sophomore|junior|senior|penultimate|undergraduate class year)\b/i);
  const workAuthorizationRequirements = extractSentence(rawText, /\b(?:work authori[sz]ation|authorized to work|visa|sponsor(?:ship)?|citizen(?:ship)?|permanent resident)\b/i);
  const securityClearanceRequirements = extractSentence(rawText, /\b(?:security clearance|secret clearance|top secret|ts\/sci|ability to obtain (?:a )?clearance)\b/i);
  const technicalEligibility: RequirementStatus = TECHNICAL_SIGNALS.test(rawText) ? "Eligible" : "Needs verification";
  const graduationYearEligibility = determineGraduationEligibility(eligibility.graduationYears, eligibility.eligibleClassYears, eligibility.hardReasons, profile);
  const manualReviewNeeded = eligibility.graduationYears.includes(2028) && !eligibility.graduationYears.includes(profile.expectedGraduationYear);
  const studentFeasibility = determineStudentFeasibility(input, text, hoursPerWeek, onSiteDaysPerWeek, programDuration, expectedStartDate, expectedEndDate);
  const missingInformation = collectMissingInformation({
    input,
    graduationYearEligibility,
    expectedStartDate,
    expectedEndDate,
    hoursPerWeek,
    onSiteDaysPerWeek,
    programDuration,
    workAuthorizationRequirements,
    requiredDegree,
    requiredAcademicYear,
    text,
  });
  const finalClassification = classify({
    input,
    now,
    text,
    eligibilityStatus: eligibility.status,
    hardReasons: eligibility.hardReasons,
    technicalEligibility,
    graduationYearEligibility,
    studentFeasibility,
    missingInformation,
    expectedStartDate,
    expectedApplicationOpenDate,
  });
  const { conciseReason, recommendedNextAction } = explainDecision(finalClassification, eligibility.hardReasons, missingInformation, input);

  return {
    acceptedGraduationYears: eligibility.graduationYears,
    technicalEligibility,
    graduationYearEligibility,
    studentFeasibility,
    canRemainEnrolledFullTime: studentFeasibility === "Compatible" ? true : studentFeasibility === "Incompatible" ? false : null,
    missingInformation,
    finalClassification,
    conciseReason,
    recommendedNextAction,
    expectedStartDate,
    expectedEndDate,
    expectedApplicationOpenDate,
    programDuration,
    hoursPerWeek,
    onSiteDaysPerWeek,
    compensation,
    housingOrRelocationSupport,
    requiredDegree,
    requiredAcademicYear,
    workAuthorizationRequirements,
    securityClearanceRequirements,
    duplicateApplicationStatus: duplicateApplicationStatus(input.applicationStatus),
    manualReviewNeeded,
    manualReviewReason: manualReviewNeeded ? GRADUATION_2028_REVIEW_REASON : null,
  };
}

function determineGraduationEligibility(graduationYears: number[], classYears: ClassYear[], hardReasons: string[], profile: SearchProfileValues): RequirementStatus {
  if (hardReasons.some((reason) => /graduation|open to .*not |new graduates?|completed bachelor/i.test(reason))) return "Ineligible";
  if (graduationYears.includes(2028) && !graduationYears.includes(profile.expectedGraduationYear)) return "Needs verification";
  if (graduationYears.includes(profile.expectedGraduationYear) || classYears.includes(profile.currentClassYear)) return "Eligible";
  return "Needs verification";
}

function determineStudentFeasibility(input: AnalyzableOpportunity, text: string, hours: number | null, onSiteDays: number | null, duration: string | null, start: Date | null, end: Date | null): StudentFeasibilityStatus {
  const term = (input.semester ?? inferTerm(text)).toLowerCase();
  const academicSemester = /\b(fall|spring|winter)\b/.test(term);
  const summer = /\bsummer\b/.test(term);
  if (LONG_COMMITMENT_SIGNALS.test(text)) return "Incompatible";
  if (academicSemester && (FULL_TIME_SIGNALS.test(text) || (hours !== null && hours > 20) || (onSiteDays !== null && onSiteDays >= 4))) return "Incompatible";
  if (summer) {
    if (duration && durationInWeeks(duration) !== null && durationInWeeks(duration)! > 14) return "Incompatible";
    if (start && end && end.getTime() - start.getTime() > 16 * 7 * 86_400_000) return "Incompatible";
    if ((duration && durationInWeeks(duration) !== null) || (start && end)) return "Compatible";
    return "Needs verification";
  }
  if (academicSemester && PART_TIME_SIGNALS.test(text) && hours !== null && hours <= 20 && (input.remoteStatus === "Remote" || input.remoteStatus === "Hybrid" || /\bnew york|nyc|jersey city\b/.test((input.location ?? "").toLowerCase())) && (onSiteDays === null || onSiteDays <= 3)) return "Compatible";
  return "Needs verification";
}

function collectMissingInformation(input: {
  input: AnalyzableOpportunity;
  graduationYearEligibility: RequirementStatus;
  expectedStartDate: Date | null;
  expectedEndDate: Date | null;
  hoursPerWeek: number | null;
  onSiteDaysPerWeek: number | null;
  programDuration: string | null;
  workAuthorizationRequirements: string | null;
  requiredDegree: string | null;
  requiredAcademicYear: string | null;
  text: string;
}) {
  const missing: string[] = [];
  if (input.graduationYearEligibility === "Needs verification") missing.push("Graduation-year eligibility");
  if (!input.input.semester) missing.push("Internship term");
  if (!input.expectedStartDate) missing.push("Start date");
  if (!input.expectedEndDate) missing.push("End date");
  if (input.hoursPerWeek === null && !FULL_TIME_SIGNALS.test(input.text)) missing.push("Weekly hours");
  if (!input.programDuration) missing.push("Program duration");
  if (!input.input.location || /^unspecified$/i.test(input.input.location)) missing.push("Location");
  if (!input.workAuthorizationRequirements) missing.push("Work authorization");
  if (input.input.remoteStatus === "Unspecified" || ((input.input.remoteStatus === "Hybrid" || input.input.remoteStatus === "On-site") && input.onSiteDaysPerWeek === null)) missing.push("On-site expectations");
  if (!input.requiredAcademicYear) missing.push("Academic standing");
  if (!input.requiredDegree && !STUDENT_SIGNALS.test(input.text)) missing.push("Degree requirements");
  return [...new Set(missing)];
}

function classify(input: {
  input: AnalyzableOpportunity;
  now: Date;
  text: string;
  eligibilityStatus: string;
  hardReasons: string[];
  technicalEligibility: RequirementStatus;
  graduationYearEligibility: RequirementStatus;
  studentFeasibility: StudentFeasibilityStatus;
  missingInformation: string[];
  expectedStartDate: Date | null;
  expectedApplicationOpenDate: Date | null;
}): FinalClassification {
  const closed = hasClosedOpportunitySignal(input.input) || input.input.isActive === false;
  const expired = Boolean(input.input.deadline && input.input.deadline < input.now) || Boolean(input.expectedStartDate && input.expectedStartDate < input.now);
  const outsideUs = input.hardReasons.some((reason) => /geographic eligibility/i.test(reason));
  const highValueTechnicalTitle = /\b(software|engineer(?:ing)?|artificial intelligence|machine learning|\bai\b|\bml\b|data engineer|developer tools?|forward deployed|technical product|research engineer)\b/i.test(input.input.position);
  const highValueGraduationMismatch = input.technicalEligibility === "Eligible" && highValueTechnicalTitle && input.hardReasons.some((reason) => /graduation|open to .*not /i.test(reason));
  if (closed || expired || outsideUs) return "REJECT";
  if (input.studentFeasibility === "Incompatible") return "STUDENT-INCOMPATIBLE";
  if (input.eligibilityStatus === "Not eligible" || input.graduationYearEligibility === "Ineligible") return highValueGraduationMismatch ? "HIGH-VALUE BUT INELIGIBLE" : "REJECT";

  if (input.expectedApplicationOpenDate && input.expectedApplicationOpenDate > input.now) {
    const daysUntilOpen = (input.expectedApplicationOpenDate.getTime() - input.now.getTime()) / 86_400_000;
    return daysUntilOpen <= 90 ? "APPLY SOON" : "FUTURE WATCHLIST";
  }
  if (FUTURE_SIGNALS.test(input.text)) return "FUTURE WATCHLIST";
  if (input.missingInformation.length || input.studentFeasibility === "Needs verification" || input.eligibilityStatus === "Eligibility unclear") return "NEEDS VERIFICATION";
  if (isVerifiedOpen(input.input, input.now) && input.technicalEligibility === "Eligible" && input.graduationYearEligibility === "Eligible") return "APPLY NOW";
  return "NEEDS VERIFICATION";
}

function explainDecision(classification: FinalClassification, hardReasons: string[], missing: string[], input: AnalyzableOpportunity) {
  const company = input.company;
  switch (classification) {
    case "APPLY NOW": return { conciseReason: "Verified open, eligible for the 2029 graduation timeline, and compatible with continued enrollment.", recommendedNextAction: "Review the official posting and submit a tailored application." };
    case "APPLY SOON": return { conciseReason: "A relevant application window is expected to open within about 90 days.", recommendedNextAction: `Prepare a tailored resume and monitor ${company} for the opening date.` };
    case "FUTURE WATCHLIST": return { conciseReason: "Strong future-cycle fit, but the application is not currently open.", recommendedNextAction: `Monitor ${company}; prepare project bullets and interview materials before the next cycle opens.` };
    case "NEEDS VERIFICATION": return { conciseReason: `Promising, but ${missing.slice(0, 3).join(", ").toLowerCase() || "important requirements"} must be verified.`, recommendedNextAction: "Open the official posting and confirm every missing eligibility and scheduling fact before applying." };
    case "HIGH-VALUE BUT INELIGIBLE": return { conciseReason: hardReasons[0] ?? "Strong technical fit, but a hard eligibility rule excludes the 2029 graduation timeline.", recommendedNextAction: `Do not apply unless the requirement changes; monitor ${company} for a 2029-eligible underclassman role.` };
    case "STUDENT-INCOMPATIBLE": return { conciseReason: "The schedule or commitment conflicts with remaining a full-time undergraduate.", recommendedNextAction: "Do not apply unless the employer confirms a student-compatible schedule." };
    default: return { conciseReason: hardReasons[0] ?? "Expired, geographically incompatible, too senior, or otherwise unsuitable.", recommendedNextAction: "Exclude from the active application list." };
  }
}

function duplicateApplicationStatus(status: ApplicationStatus | undefined): DuplicateApplicationStatus {
  if (!status || ["Not Reviewed", "Interested", "Archived"].includes(status)) return "NOT APPLIED";
  if (status === "Applying") return "POSSIBLY APPLIED";
  if (status === "Applied") return "APPLIED";
  return "APPLICATION CONFIRMED";
}

function isVerifiedOpen(input: AnalyzableOpportunity, now: Date) {
  if (!input.applyUrl || input.isActive === false || (input.missingCheckCount ?? 0) > 0) return false;
  if (!input.lastVerified) return false;
  return now.getTime() - input.lastVerified.getTime() <= 14 * 86_400_000;
}

function parseHoursPerWeek(text: string) {
  const range = text.match(/\b(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\s*hours?\s*(?:a|per)\s*week\b/i);
  if (range) return Math.max(Number(range[1]), Number(range[2]));
  const single = text.match(/\b(?:up to\s*)?(\d{1,2})\s*hours?\s*(?:a|per)\s*week\b/i);
  return single ? Number(single[1]) : null;
}

function parseOnSiteDays(text: string) {
  const numeric = text.match(/\b([1-5])\s+days?\s*(?:a|per)\s*week\s+(?:in|at)\s+(?:the )?(?:office|site)\b/i)
    ?? text.match(/\b(?:in[- ]office|on[- ]site)\s+([1-5])\s+days?\s*(?:a|per)\s*week\b/i);
  if (numeric) return Number(numeric[1]);
  if (/\b(?:five|5)[- ]days?[- ](?:a[- ])?week\s+(?:on[- ]site|in[- ]office)\b/i.test(text)) return 5;
  return null;
}

function parseProgramDuration(text: string, start: Date | null, end: Date | null) {
  const match = text.match(/\b(\d{1,2})\s*(?:-|–)?\s*(weeks?|months?)\b/i);
  if (match) return `${match[1]} ${match[2].toLowerCase()}`;
  if (/\b(one[- ]year|1[- ]year|12[- ]month|year[- ]long|full academic year)\b/i.test(text)) return "1 year";
  if (start && end && end > start) return `${Math.round((end.getTime() - start.getTime()) / (7 * 86_400_000))} weeks`;
  return null;
}

function durationInWeeks(duration: string) {
  const match = duration.match(/(\d+)\s*(week|month|year)/i);
  if (!match) return null;
  const value = Number(match[1]);
  return /year/i.test(match[2]) ? value * 52 : /month/i.test(match[2]) ? value * 4.345 : value;
}

function inferTerm(text: string) {
  return text.match(/\b(fall|winter|spring|summer)\s+20\d{2}\b/i)?.[0] ?? "";
}

function parseDateRange(text: string, now: Date) {
  const date = String.raw`(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?(?:,)?\s+20\d{2}`;
  const match = text.match(new RegExp(`\\b(${date})\\s*(?:-|–|to|through)\\s*(${date})`, "i"));
  return { start: match ? parseDate(match[1], now) : null, end: match ? parseDate(match[2], now) : null };
}

function parseLabeledDate(text: string, label: RegExp, now: Date) {
  const date = String.raw`((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?(?:,)?\s+20\d{2}|20\d{2}-\d{2}-\d{2})`;
  const match = text.match(new RegExp(`${label.source}\\s*(?:is|:|-)?\\s*${date}`, "i"));
  return match ? parseDate(match[1], now) : null;
}

function parseDate(value: string, now: Date) {
  const normalized = value.replace(/(\d)(st|nd|rd|th)/gi, "$1").replace(/,/g, "");
  const parsed = new Date(normalized.includes("T") ? normalized : `${normalized} 12:00:00`);
  return Number.isNaN(parsed.getTime()) || parsed.getFullYear() < now.getFullYear() - 2 || parsed.getFullYear() > now.getFullYear() + 3 ? null : parsed;
}

function extractSentence(text: string, pattern: RegExp) {
  return text.split(/(?<=[.!?])\s+/).map((sentence) => sentence.trim()).find((sentence) => pattern.test(sentence))?.slice(0, 500) ?? null;
}
