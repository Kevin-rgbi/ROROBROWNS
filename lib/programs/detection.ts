import type { ProgramFacts } from "@/lib/programs/extraction";

export type OpportunityPageDecision = {
  decision: "accept" | "review" | "reject";
  confidence: number;
  reasons: string[];
};

export function detectOpportunityPage(input: {
  facts: ProgramFacts;
  pageUrl: string;
  now?: Date;
}): OpportunityPageDecision {
  const now = input.now ?? new Date();
  const { facts } = input;
  const combined = `${facts.title ?? ""} ${facts.description}`;
  let path = "";
  try {
    path = new URL(input.pageUrl).pathname.toLowerCase();
  } catch {
    return { decision: "reject", confidence: 1, reasons: ["The page URL is invalid."] };
  }

  const reasons: string[] = [];
  const archivePath = /\/(?:news|press|stories|alumni|archive|past-events?|recap)(?:\/|$)/.test(path);
  const archiveText = /\b(alumni|past cohort|cohort recap|meet the (?:20\d{2} )?(?:fellows|winners|participants)|looking back|event recap)\b/i.test(combined);
  const courseOnly = /\b(course catalog|course description|credit hours?|registrar|syllabus|academic credits?)\b/i.test(combined)
    && !/\b(selective|application|apply|fellowship|scholarship|accelerator|competition|hackathon)\b/i.test(combined);
  const oldNamedCycle = facts.cohortYear !== null && facts.cohortYear < now.getUTCFullYear() && (archivePath || archiveText);

  if (courseOnly) return { decision: "reject", confidence: 0.99, reasons: ["Course-only catalog page without a selective opportunity signal."] };
  if (archivePath && archiveText) reasons.push("Official archive, news, or recap page.");
  if (oldNamedCycle) reasons.push("The named cohort is a past cycle.");
  if (facts.programApplicationState === "closed") reasons.push("The application cycle is closed or its deadline has passed.");
  if (reasons.length && (facts.programApplicationState === "closed" || oldNamedCycle || archiveText)) {
    return { decision: "reject", confidence: 0.99, reasons };
  }

  const futureDeadline = facts.applicationDeadline !== null && facts.applicationDeadline >= now;
  const futureOpening = facts.applicationOpenDate !== null && facts.applicationOpenDate >= now;
  const directApplication = Boolean(facts.officialApplicationUrl);
  const interest = facts.programApplicationState === "expression_of_interest" && Boolean(facts.expressionOfInterestUrl);
  const rolling = facts.programApplicationState === "rolling";
  const active = facts.programApplicationState === "open";
  const qualifyingRegistration = /\b(register (?:now|to attend)|registration (?:is )?open|reserve your (?:spot|seat))\b/i.test(combined)
    && /\b(conference|hackathon|competition|showcase|workshop|summit)\b/i.test(combined);

  if (futureDeadline) reasons.push("A future application deadline is present.");
  if (futureOpening) reasons.push("A recognizable upcoming application opening is present.");
  if (rolling) reasons.push("The official page states applications are reviewed on a rolling basis.");
  if (interest) reasons.push("An official expression-of-interest form is currently available.");
  if (directApplication && (active || futureDeadline || rolling)) reasons.push("A direct official application link is available.");
  if (qualifyingRegistration) reasons.push("Qualifying registration is open.");

  if (futureDeadline || futureOpening || rolling || interest || qualifyingRegistration || (directApplication && active)) {
    return { decision: "accept", confidence: 0.98, reasons };
  }

  const plausible = /\b(fellowship|scholarship|accelerator|incubator|research|internship|competition|hackathon|conference|leadership|student program|venture studio|grant)\b/i.test(combined);
  if (plausible) {
    return {
      decision: "review",
      confidence: 0.55,
      reasons: ["The page describes a plausible opportunity but lacks enough active-cycle evidence."],
    };
  }

  return { decision: "reject", confidence: 0.85, reasons: ["No selective opportunity or active application signal was found."] };
}
