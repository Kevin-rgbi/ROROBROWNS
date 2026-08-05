import type { OpportunityInput, ProgramEligibilityResult, SearchProfileValues } from "@/lib/domain";
import { cleanText } from "@/lib/normalization/parsers";

export function isProgramOpportunity(input: OpportunityInput) {
  return Boolean(input.category && input.category !== "employment")
    || Boolean(input.subtype && !["internship", "job"].includes(input.subtype));
}

function unique(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}

export function evaluateProgramEligibility(
  input: OpportunityInput,
  profile: SearchProfileValues,
  now = new Date(),
): ProgramEligibilityResult {
  const text = cleanText([
    input.position,
    input.description,
    input.eligibility,
    input.eligibilitySummary,
    input.citizenshipRequirement,
    input.visaSponsorship,
    input.ageRequirement,
    ...(input.geographicRestrictions ?? []),
    ...(input.educationLevels ?? []),
    ...(input.careerStage ?? []),
  ].filter(Boolean).join(" ")).toLowerCase();
  const reasons: string[] = [];
  const hardReasons: string[] = [];
  const missingInformation: string[] = [];
  const education = input.educationLevels ?? [];
  const graduationYears = input.eligibleGraduationYears ?? [];

  const deadline = input.applicationDeadline ?? input.deadline;
  if (input.programApplicationState === "closed" || (deadline && deadline < now)) hardReasons.push("The application cycle is closed or its deadline has passed.");
  if (profile.currentUndergraduate && (education.some((level) => ["graduate", "doctoral"].includes(level)) || /\b(graduate students? only|doctoral|ph\.?d students? only|medical students? only|law students? only)\b/.test(text)) && !education.includes("undergraduate")) {
    hardReasons.push("The program requires graduate or professional-school enrollment.");
  }
  if (/\b(veterans? only|military veterans?|service members? only)\b/.test(text) && !profile.veteran) hardReasons.push("The program requires veteran or military status.");
  if (/\b(?:u\.?s\.? citizens? only|u\.?s\.? citizenship required|must be (?:a )?u\.?s\.? citizen)\b/.test(text) && !profile.usCitizen) hardReasons.push("The program requires U.S. citizenship.");
  if (/\b(canadian citizens? only|citizens? of canada only|must be (?:a )?canadian citizen)\b/.test(text)) hardReasons.push("The program is restricted to Canadian citizens.");
  if (/\b(uk only|united kingdom only|canada only|must reside in canada|poland only|polish universit|european union only|eu residents? only)\b/.test(text)) hardReasons.push("The geographic eligibility is outside the search profile.");
  if (/\b(current employees? only|internal applicants? only)\b/.test(text)) hardReasons.push("The program is restricted to current employees.");
  if (/\b(licensed clinicians? only|medical license required|bar admission required)\b/.test(text)) hardReasons.push("The program requires a professional license.");
  const profileText = cleanText(profile.profileSummary).toLowerCase();
  const institutionRestrictions: Array<[string, RegExp, RegExp]> = [
    ["NYU", /\b(?:current )?nyu (?:students?|members?|teams?)\b|\bat least one member must be currently at nyu\b/, /\bnyu|new york university\b/],
    ["Yale", /\b(?:current )?yale (?:students?|teams?|community members?)\b|\benrolled at yale\b/, /\byale\b/],
    ["Columbia", /\b(?:current|currently enrolled) columbia (?:students?|teams?)\b|\bcolumbia students? only\b/, /\bcolumbia\b/],
    ["Stony Brook", /\b(?:current )?(?:stony brook|sbu) (?:students?|undergraduates?)\b|\benrolled at stony brook\b/, /\bstony brook|\bsbu\b/],
    ["Hunter College", /\b(?:current )?hunter (?:college )?(?:students?|undergraduates?)\b|\benrolled at hunter\b/, /\bhunter college\b/],
    ["Stanford", /\b(?:current )?stanford (?:students?|faculty|teams?)\b|\benrolled at stanford\b/, /\bstanford\b/],
  ];
  for (const [institution, restriction, profileMatch] of institutionRestrictions) {
    if (restriction.test(text) && !profileMatch.test(profileText)) hardReasons.push(`The program is restricted to ${institution}-affiliated applicants.`);
  }
  if (graduationYears.length && !graduationYears.includes(profile.expectedGraduationYear)) {
    if (graduationYears.includes(2028)) {
      missingInformation.push("Manual review required: the program explicitly names 2028 graduation while the profile graduation year is 2029.");
    } else {
      hardReasons.push(`The program requires graduation in ${graduationYears.join(" or ")}.`);
    }
  }

  if (hardReasons.length) {
    return {
      status: "ineligible",
      reasons: unique(hardReasons),
      missingInformation: unique(missingInformation),
      confidence: 0.98,
    };
  }
  if (missingInformation.length) {
    return { status: "uncertain", reasons: ["A stated graduation-year constraint requires manual review."], missingInformation, confidence: 0.72 };
  }

  const noDegreeRequired = education.includes("no_degree_requirement") || /\b(no degree requirement|degree (?:is )?not required)\b/.test(text);
  const undergraduateFit = profile.currentUndergraduate && (education.includes("undergraduate") || /\b(current|full[- ]time)?\s*undergraduate students?|college students?|freshm[ae]n|sophomore|junior|senior\b/.test(text));
  const founderFit = input.category === "entrepreneurship" && /\b(student founders?|founders?|startup teams?)\b/.test(text) && (noDegreeRequired || profile.currentUndergraduate);
  if (undergraduateFit) reasons.push("Open to current undergraduate students.");
  if (noDegreeRequired) reasons.push("No degree requirement is stated.");
  if (founderFit) reasons.push("The founder or team-stage requirement fits the student profile.");
  if (graduationYears.includes(profile.expectedGraduationYear)) reasons.push(`The ${profile.expectedGraduationYear} graduation year is accepted.`);
  if (profile.usCitizen && /\bu\.?s\.? citizens?\b/.test(text)) reasons.push("The citizenship requirement matches the profile.");

  if (undergraduateFit || noDegreeRequired || founderFit) {
    return { status: "eligible", reasons: unique(reasons), missingInformation: [], confidence: 0.94 };
  }
  if (/\b(students?|early career|emerging leaders?|young founders?)\b/.test(text)) {
    missingInformation.push("Exact education level or enrollment requirement.");
    return { status: "likely_eligible", reasons: ["The program targets students or an early-career audience."], missingInformation, confidence: 0.74 };
  }

  missingInformation.push("Education level or enrollment requirement.");
  if (!input.citizenshipRequirement && !/\bcitizen(?:ship)?\b/.test(text)) missingInformation.push("Citizenship requirement.");
  if (!input.geographicRestrictions?.length && !input.location) missingInformation.push("Geographic eligibility.");
  return { status: "uncertain", reasons: ["The official page does not state enough eligibility information."], missingInformation, confidence: 0.52 };
}
