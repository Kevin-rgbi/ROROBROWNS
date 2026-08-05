import { createHash } from "node:crypto";
import type { NotificationOpportunityCandidate } from "@/lib/notifications/selection";

export type NotificationReason =
  | "program_reopened"
  | "expression_of_interest_available"
  | "new_high_match_fellowship"
  | "new_high_match_research_program"
  | "new_high_match_accelerator"
  | "new_high_match_scholarship"
  | "new_high_match_competition"
  | "new_high_match_opportunity"
  | "opportunity_updated";

export function notificationReason(candidate: NotificationOpportunityCandidate): NotificationReason {
  if (candidate.changeType === "reopened") return "program_reopened";
  if (candidate.programApplicationState === "expression_of_interest") return "expression_of_interest_available";
  if (candidate.changeType === "updated") return "opportunity_updated";
  if (candidate.subtype === "fellowship") return "new_high_match_fellowship";
  if (["reu", "research_program"].includes(candidate.subtype ?? "") || candidate.category === "research") return "new_high_match_research_program";
  if (["accelerator", "incubator", "venture_studio", "founder_program"].includes(candidate.subtype ?? "") || candidate.category === "entrepreneurship") return "new_high_match_accelerator";
  if (["scholarship", "grant"].includes(candidate.subtype ?? "") || candidate.category === "funding") return "new_high_match_scholarship";
  if (["hackathon", "pitch_competition"].includes(candidate.subtype ?? "") || candidate.category === "competition") return "new_high_match_competition";
  return "new_high_match_opportunity";
}

export function createNotificationFingerprint(candidate: NotificationOpportunityCandidate, reason: NotificationReason) {
  const identity = candidate.opportunityId
    ?? `${candidate.company.normalize("NFKD").toLowerCase()}|${candidate.position.normalize("NFKD").toLowerCase()}`;
  const cycle = candidate.cohortYear ?? candidate.programApplicationState ?? "current";
  return createHash("sha256").update(`${identity}|${cycle}|${reason}`).digest("hex");
}
