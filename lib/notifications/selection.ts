import type { FinalClassification, OpportunityCategory, OpportunitySubtype, ProgramApplicationState, ScoreReason } from "@/lib/domain";
import { createNotificationFingerprint, notificationReason } from "@/lib/notifications/fingerprint";
import type { OpportunityChangeType } from "@/lib/refresh/change-detection";

export type NotificationOpportunityCandidate = {
  opportunityId?: string;
  contentHash?: string;
  company: string;
  position: string;
  category?: OpportunityCategory | null;
  subtype?: OpportunitySubtype | null;
  cohortYear?: number | null;
  programApplicationState?: ProgramApplicationState | null;
  applyUrl: string;
  matchScore: number;
  scoreReasons: ScoreReason[];
  missingInformation: string[];
  deadline: Date | null;
  priorityDeadline?: Date | null;
  changeType: OpportunityChangeType;
  rollingOrEarlyClose: boolean;
  underclassProgram: boolean;
  exceptionalRelevant: boolean;
  finalClassification: FinalClassification;
  dateDiscovered: Date;
};

const NOTIFIABLE_CHANGES = new Set<OpportunityChangeType>(["new", "reopened", "updated"]);
const REJECTED_CLASSIFICATIONS = new Set<FinalClassification>(["REJECT", "HIGH-VALUE BUT INELIGIBLE", "STUDENT-INCOMPATIBLE"]);

function daysUntilDeadline(deadline: Date | null, now: Date) {
  if (!deadline) return Number.POSITIVE_INFINITY;
  const days = (deadline.getTime() - now.getTime()) / 86_400_000;
  return days >= 0 ? days : Number.POSITIVE_INFINITY;
}

export function selectNotificationOpportunitiesWithHistory(
  items: NotificationOpportunityCandidate[],
  history: Set<string>,
  now = new Date(),
  limit = 10,
  highMatchThreshold = 85,
  deadlineDays = 14,
) {
  return selectNotificationOpportunities(items, now, limit, highMatchThreshold, deadlineDays).filter((item) => {
    const fingerprint = createNotificationFingerprint(item, notificationReason(item));
    return !history.has(fingerprint) && (!item.opportunityId || !history.has(item.opportunityId));
  });
}

export function selectNotificationOpportunities(
  items: NotificationOpportunityCandidate[],
  now = new Date(),
  limit = 10,
  highMatchThreshold = 85,
  deadlineDays = 14,
) {
  const strictHighMatchThreshold = Math.max(85, highMatchThreshold);
  const strictDeadlineDays = Math.min(14, Math.max(1, deadlineDays));
  return items
    .filter((item) => {
      if (!NOTIFIABLE_CHANGES.has(item.changeType) || REJECTED_CLASSIFICATIONS.has(item.finalClassification)) return false;
      if (item.matchScore >= strictHighMatchThreshold) return true;
      if (item.matchScore < 75) return false;
      return daysUntilDeadline(item.deadline, now) <= strictDeadlineDays
        || item.rollingOrEarlyClose
        || item.underclassProgram
        || item.exceptionalRelevant;
    })
    .sort((left, right) => right.matchScore - left.matchScore
      || daysUntilDeadline(left.deadline, now) - daysUntilDeadline(right.deadline, now)
      || right.dateDiscovered.getTime() - left.dateDiscovered.getTime()
      || left.company.localeCompare(right.company)
      || left.position.localeCompare(right.position))
    .slice(0, Math.max(0, Math.min(limit, 10)));
}
