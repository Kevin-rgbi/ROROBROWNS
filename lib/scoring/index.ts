import type { OpportunityInput, ScoreReason, SearchProfileValues } from "@/lib/domain";
import { analyzeOpportunity } from "@/lib/classification";
import { evaluateEligibility } from "@/lib/eligibility";
import { hasBiomedicalComputingSignal } from "@/lib/normalization/keywords";
import { cleanText } from "@/lib/normalization/parsers";
import { DEFAULT_SEARCH_PROFILE } from "@/lib/search-profile/defaults";
import { isProgramOpportunity } from "@/lib/eligibility/program";
import { scoreProgramOpportunity } from "@/lib/scoring/program";

function reason(code: string, label: string, points: number): ScoreReason {
  return { code, label, points };
}

function includesProfileTerm(text: string, values: string[]) {
  return values.some((value) => {
    const term = cleanText(value).toLowerCase();
    if (term.length < 2) return false;
    if (term.length <= 3 && /^[a-z0-9+#.]+$/.test(term)) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(text);
    }
    return text.includes(term);
  });
}

function includesProfileLocation(text: string, values: string[]) {
  return values.some((value) => {
    const term = cleanText(value).toLowerCase();
    const broadTerm = term.replace(/\b(city|metro|metropolitan area|area|in the united states)\b/g, "").replace(/\s+/g, " ").trim();
    return (term.length >= 2 && text.includes(term)) || (broadTerm.length >= 3 && text.includes(broadTerm));
  });
}

function cap(points: number, maximum: number) {
  return Math.max(0, Math.min(points, maximum));
}

const STRONG_TECHNICAL_WORK = /\b(build|building|develop|developing|implement|deploy|production|software|engineer|machine learning|artificial intelligence|data pipeline|modeling|algorithm|python|typescript|javascript)\b/;
const TECHNICAL_OWNERSHIP = /\b(own|ownership|end[- ]to[- ]end|build|develop|implement|ship|deploy|independent project|production|research project)\b/;
const RECOGNIZED_INSTITUTION = /\b(nasa|nih|nsf|department of energy|memorial sloan kettering|msk|broad institute|rockefeller|cornell|fred hutch|cold spring harbor|google|nvidia|recursion|benchling|national laboratory|cuny|hunter college)\b/;
const MENTORSHIP = /\b(mentor|mentorship|faculty advisor|principal investigator|professional development|career development|workshops?|seminars?)\b/;
const RESEARCH_OUTPUT = /\b(publication|publish|poster|presentation|present findings|symposium|conference paper|technical report|manuscript)\b/;
const FUNDING = /\b(paid|stipend|salary|hourly|compensation|wage)\b/;
const SUPPORT = /\b(housing|relocation|travel support|travel assistance|travel reimbursement|airfare)\b/;
const REQUIRED_ADVANCED_WET_LAB = /\b(?:must|required|requires?|minimum)\b[^.]{0,100}\b(?:flow cytometry|cell culture|animal handling|mouse handling|western blot|pcr|tissue staining|wet[- ]lab)\b/;

export function scoreOpportunity(input: OpportunityInput, now = new Date(), profile: SearchProfileValues = DEFAULT_SEARCH_PROFILE) {
  if (isProgramOpportunity(input)) return scoreProgramOpportunity(input, profile, now);
  const opportunityText = cleanText(`${input.position} ${input.location ?? ""} ${input.description} ${input.eligibility ?? ""}`).toLowerCase();
  const text = `${cleanText(input.company).toLowerCase()} ${opportunityText}`;
  const eligibility = evaluateEligibility(input, now, profile);
  const decision = analyzeOpportunity(input, now, profile);
  if (eligibility.status === "Not eligible") {
    return {
      score: 0,
      reasons: [
        reason("eligibility-not-eligible", "Hard eligibility requirement does not fit the search profile", 0),
        ...eligibility.hardReasons.slice(0, 5).map((label) => reason("hard-requirement", label, 0)),
      ],
    };
  }
  if (decision.studentFeasibility === "Incompatible") {
    return { score: 0, reasons: [reason("student-incompatible", "Schedule or commitment conflicts with remaining enrolled full-time", 0)] };
  }
  if (REQUIRED_ADVANCED_WET_LAB.test(opportunityText) && !hasBiomedicalComputingSignal(opportunityText)) {
    return { score: 0, reasons: [reason("unsupported-wet-lab", "Requires advanced wet-lab experience outside the current technical profile", 0)] };
  }

  const reasons: ScoreReason[] = [];
  const add = (condition: boolean, code: string, label: string, points: number) => {
    if (condition && points > 0) reasons.push(reason(code, label, points));
  };

  const underclassProgram = Boolean(input.freshmanEligible || input.sophomoreEligible || /\b(freshm[ae]n|sophomore|rising sophomore|underclassm[ae]n|all undergraduates|first[- ]years?)\b/.test(text));
  const explicitGraduationFit = decision.acceptedGraduationYears.includes(profile.expectedGraduationYear);
  const studentFit = eligibility.eligibleClassYears.includes(profile.currentClassYear) || explicitGraduationFit;
  const subjectMatch = includesProfileTerm(text, [...profile.targetRoles, ...profile.interests]);
  const skillMatch = includesProfileTerm(text, profile.skills);
  const strongTechnicalWork = STRONG_TECHNICAL_WORK.test(text);
  const computationalBiomedical = hasBiomedicalComputingSignal(opportunityText);
  const technicalOwnership = TECHNICAL_OWNERSHIP.test(text);
  const recognized = RECOGNIZED_INSTITUTION.test(text) || /\.(?:gov|edu)\b/.test(input.sourceUrl);
  const locationMatch = includesProfileLocation(`${input.location ?? ""} ${input.remoteStatus ?? ""}`.toLowerCase(), [profile.homeLocation, ...profile.locationPreferences])
    || (input.remoteStatus === "Remote" && profile.locationPreferences.some((item) => /remote/i.test(item)))
    || (input.remoteStatus === "Hybrid" && profile.locationPreferences.some((item) => /hybrid/i.test(item)));

  const eligibilityPoints = cap(
    (eligibility.status === "Eligible" ? 15 : eligibility.status === "Likely eligible" ? 12 : 8)
      + (studentFit ? 5 : 0)
      + (underclassProgram ? 5 : 0),
    25,
  );
  add(true, "eligibility-confidence", "Eligibility confidence and current-student fit", eligibilityPoints);

  const technicalPoints = cap((subjectMatch ? 10 : 0) + (skillMatch ? 10 : 0), 20);
  add(subjectMatch, "technical-alignment", "Matches target software, AI, data, or research roles", 10);
  add(skillMatch, "skill-alignment", "Matches programming, ML, LLM, data, or product-building skills", 10);

  const workPoints = cap((strongTechnicalWork ? 12 : 0) + ((computationalBiomedical || technicalOwnership) ? 8 : 0), 20);
  add(strongTechnicalWork, "technical-work", "Substantial software, AI, data, modeling, or computational work", 12);
  add(computationalBiomedical, "computational-biomedical", "Computational biomedical, genomics, clinical-data, or oncology alignment", 8);
  add(!computationalBiomedical && technicalOwnership, "technical-ownership", "Clear technical project ownership or production responsibility", 8);

  const careerPoints = cap((recognized ? 7 : 0) + (technicalOwnership ? 8 : 0), 15);
  add(recognized, "institution-credibility", "Credible official institution or high-value technical organization", 7);
  add(technicalOwnership, "resume-value", "Strong resume value through ownership and concrete impact", 8);

  const mentorshipPoints = cap((MENTORSHIP.test(text) ? 5 : 0) + (RESEARCH_OUTPUT.test(text) ? 5 : 0), 10);
  add(MENTORSHIP.test(text), "mentorship", "Structured mentorship or professional development", 5);
  add(RESEARCH_OUTPUT.test(text), "research-output", "Publication, poster, presentation, or research-output potential", 5);

  const fundingPoints = cap(((input.paid === true || FUNDING.test(text)) ? 3 : 0) + (SUPPORT.test(text) ? 2 : 0), 5);
  add(input.paid === true || FUNDING.test(text), "funded", "Paid role or verified stipend", 3);
  add(SUPPORT.test(text), "participant-support", "Housing, relocation, or travel support", 2);

  const logisticsPoints = cap((locationMatch ? 3 : 0) + (decision.studentFeasibility === "Compatible" ? 2 : 0), 5);
  add(locationMatch, "location-fit", "New York City, New York metro, hybrid, or U.S.-remote fit", 3);
  add(decision.studentFeasibility === "Compatible", "schedule-fit", "Program schedule is compatible with continued full-time enrollment", 2);

  return {
    score: cap(eligibilityPoints + technicalPoints + workPoints + careerPoints + mentorshipPoints + fundingPoints + logisticsPoints, 100),
    reasons,
  };
}
