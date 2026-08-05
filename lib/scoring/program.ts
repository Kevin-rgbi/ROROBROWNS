import type { OpportunityInput, OpportunityScoreBreakdown, ScoreReason, SearchProfileValues } from "@/lib/domain";
import { evaluateProgramEligibility } from "@/lib/eligibility/program";
import { cleanText } from "@/lib/normalization/parsers";

function reason(code: string, label: string, points: number): ScoreReason {
  return { code, label, points };
}

function containsProfileTerm(text: string, values: string[]) {
  return values.some((value) => {
    const term = cleanText(value).toLowerCase();
    return term.length >= 2 && text.includes(term);
  });
}

function normalized(points: number, maximum: number) {
  return Math.round(Math.max(0, Math.min(100, points / maximum * 100)));
}

export function scoreProgramOpportunity(input: OpportunityInput, profile: SearchProfileValues, now = new Date()) {
  const text = cleanText(`${input.company} ${input.position} ${input.description} ${input.eligibilitySummary ?? ""} ${(input.disciplineTags ?? []).join(" ")} ${(input.sectorTags ?? []).join(" ")}`).toLowerCase();
  const eligibility = evaluateProgramEligibility(input, profile, now);
  const reasons: ScoreReason[] = [];
  const concerns = [...eligibility.missingInformation];
  if (eligibility.status === "ineligible" || eligibility.status === "likely_ineligible") {
    const breakdown: OpportunityScoreBreakdown = {
      total: 0,
      fitScore: 0,
      eligibilityScore: 0,
      urgencyScore: 0,
      strategicValueScore: 0,
      fundingValueScore: 0,
      logisticsScore: 0,
      applicationEffortScore: 0,
      reasons: eligibility.reasons,
      concerns,
    };
    return { total: 0, score: 0, reasons: [reason("program-ineligible", eligibility.reasons[0] ?? "Hard program eligibility requirement does not fit.", 0)], breakdown, eligibility };
  }

  const academicTerm = /\b(fall|spring|winter)\b/i.test(`${input.semester ?? ""} ${input.programDurationText ?? ""}`);
  if ((input.commitmentHoursPerWeek ?? 0) > 20 && academicTerm) {
    const breakdown: OpportunityScoreBreakdown = {
      total: 0,
      fitScore: 0,
      eligibilityScore: 0,
      urgencyScore: 0,
      strategicValueScore: 0,
      fundingValueScore: 0,
      logisticsScore: 0,
      applicationEffortScore: 0,
      reasons: [],
      concerns: ["The academic-term weekly commitment conflicts with full-time enrollment."],
    };
    return { total: 0, score: 0, reasons: [reason("program-student-incompatible", breakdown.concerns[0], 0)], breakdown, eligibility };
  }

  let fitPoints = 0;
  const profileFit = containsProfileTerm(text, [...profile.targetRoles, ...profile.interests, ...profile.skills]);
  if (profileFit) {
    fitPoints += 10;
    reasons.push(reason("program-profile-fit", "Matches the search profile’s technical skills or interests.", 10));
  }
  if (/\b(ai|artificial intelligence|machine learning|software|data|llm|engineering|python|technology)\b/.test(text)) fitPoints += 5;
  if (/\b(healthcare|clinical|biomedical|cancer|oncology|biotechnology)\b/.test(text)) {
    fitPoints += 5;
    reasons.push(reason("program-healthcare-fit", "Strong healthcare or biomedical innovation alignment.", 5));
  }
  if (input.category === "research" || /\bresearch\b/.test(text)) {
    fitPoints += 6;
    reasons.push(reason("program-research-fit", "Research experience aligns with the profile.", 6));
  }
  if (input.category === "entrepreneurship" || /\b(founder|startup|venture|accelerator)\b/.test(text)) {
    fitPoints += 6;
    reasons.push(reason("program-entrepreneurship-fit", "Founder and startup-building value aligns with the profile.", 6));
  }
  if (input.category === "leadership" || /\bleadership\b/.test(text)) fitPoints += 4;
  fitPoints = Math.min(30, fitPoints);

  const eligibilityPoints = eligibility.status === "eligible" ? 20 : eligibility.status === "likely_eligible" ? 16 : 10;
  reasons.push(reason("program-eligibility-fit", "Career stage and stated eligibility fit.", eligibilityPoints));

  let strategicPoints = 0;
  if (/\b(nasa|nih|nsf|msk|memorial sloan kettering|cornell|google|nvidia|university|institute|national laboratory)\b/.test(text) || /\.(?:edu|gov)\b/.test(input.sourceUrl)) strategicPoints += 5;
  if (/\b(mentor|mentorship|faculty|advisor|professional development)\b/.test(text)) strategicPoints += 5;
  if (/\b(poster|publication|presentation|showcase|demo day|research output)\b/.test(text)) strategicPoints += 5;
  if (/\b(selective|competitive|cohort|fellowship|accelerator)\b/.test(text)) strategicPoints += 5;
  strategicPoints = Math.min(20, strategicPoints);
  if (strategicPoints) reasons.push(reason("program-strategic-value", "Brand, mentorship, network, selectivity, or output value.", strategicPoints));

  let fundingPoints = 0;
  if (input.stipendAmount || input.fundingAmount || input.prizeAmount || input.paid === true) fundingPoints += 7;
  if (/\b(housing|travel support|participant support|relocation|airfare)\b/.test(text)) fundingPoints += 3;
  fundingPoints = Math.min(10, fundingPoints);
  if (fundingPoints) reasons.push(reason("program-funding-value", "Funding, stipend, prize, or participant support is available.", fundingPoints));

  let logisticsPoints = 0;
  const locationText = `${input.location ?? ""} ${input.remoteStatus ?? ""}`.toLowerCase();
  if (input.remoteStatus === "Remote" || input.remoteStatus === "Hybrid" || profile.locationPreferences.some((location) => locationText.includes(location.toLowerCase().replace(/ metropolitan area| metro| city/g, "")))) logisticsPoints += 6;
  if (input.commitmentHoursPerWeek !== null && input.commitmentHoursPerWeek !== undefined && input.commitmentHoursPerWeek <= 20) logisticsPoints += 4;
  logisticsPoints = Math.min(10, logisticsPoints);
  if (logisticsPoints) reasons.push(reason("program-logistics-fit", "Location and time commitment fit continued enrollment.", logisticsPoints));

  let urgencyPoints = 0;
  const deadline = input.applicationDeadline ?? input.deadline;
  if (deadline && deadline >= now) {
    const days = (deadline.getTime() - now.getTime()) / 86_400_000;
    urgencyPoints = days <= 14 ? 5 : days <= 45 ? 4 : 3;
  } else if (["rolling", "expression_of_interest", "open"].includes(input.programApplicationState ?? "")) urgencyPoints = 3;
  if (urgencyPoints) reasons.push(reason("program-active-cycle", "The application cycle is active or approaching its deadline.", urgencyPoints));

  const requirements = [input.requiresEssay, input.requiresRecommendation, input.requiresPortfolio, input.requiresVideo, input.requiresTranscript].filter(Boolean).length;
  let effortPoints = Math.max(0, 5 - requirements * 0.65 - (input.applicationFee ? 1.5 : 0));
  if (input.requiresResume || input.requiresCv) effortPoints -= 0.25;
  effortPoints = Math.max(0, Math.round(effortPoints * 10) / 10);
  if (requirements || input.applicationFee) concerns.push("The application requires additional materials or a fee.");
  reasons.push(reason("program-application-feasibility", "Application effort is feasible before the deadline.", effortPoints));

  const total = Math.round(Math.min(100, fitPoints + eligibilityPoints + strategicPoints + fundingPoints + logisticsPoints + urgencyPoints + effortPoints));
  const breakdown: OpportunityScoreBreakdown = {
    total,
    fitScore: normalized(fitPoints, 30),
    eligibilityScore: normalized(eligibilityPoints, 20),
    urgencyScore: normalized(urgencyPoints, 5),
    strategicValueScore: normalized(strategicPoints, 20),
    fundingValueScore: normalized(fundingPoints, 10),
    logisticsScore: normalized(logisticsPoints, 10),
    applicationEffortScore: normalized(effortPoints, 5),
    reasons: reasons.map((item) => item.label),
    concerns,
  };
  return { total, score: total, reasons, breakdown, eligibility };
}
