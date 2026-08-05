export type OpportunityChangeType = "new" | "unchanged" | "updated" | "reopened" | "closed";

export type OpportunityChangeComparable = {
  contentHash: string;
  deadline: Date | null;
  eligibility: string | null;
  location: string | null;
  applyUrl: string;
  isActive: boolean;
  applicationDeadline?: Date | null;
  priorityDeadline?: Date | null;
  programApplicationState?: string | null;
  cohortYear?: number | null;
  eligibilityResult?: unknown;
};

export type OpportunityChange = {
  type: OpportunityChangeType;
  changedFields: string[];
  notificationEligible: boolean;
};

function sameDate(left: Date | null, right: Date | null) {
  return left?.getTime() === right?.getTime();
}

function sameText(left: string | null, right: string | null) {
  return (left ?? "").trim() === (right ?? "").trim();
}

export function classifyOpportunityChange(
  existing: OpportunityChangeComparable | null,
  incoming: OpportunityChangeComparable,
): OpportunityChange {
  if (!existing) return { type: "new", changedFields: [], notificationEligible: true };
  const programChangedFields: string[] = [];
  if (existing.isActive !== incoming.isActive) programChangedFields.push("isActive");
  if (!sameDate(existing.applicationDeadline ?? null, incoming.applicationDeadline ?? null)) programChangedFields.push("applicationDeadline");
  if (!sameDate(existing.priorityDeadline ?? null, incoming.priorityDeadline ?? null)) programChangedFields.push("priorityDeadline");
  if (!sameText(existing.programApplicationState ?? null, incoming.programApplicationState ?? null)) programChangedFields.push("programApplicationState");
  if ((existing.cohortYear ?? null) !== (incoming.cohortYear ?? null)) programChangedFields.push("cohortYear");
  if (JSON.stringify(existing.eligibilityResult ?? null) !== JSON.stringify(incoming.eligibilityResult ?? null)) programChangedFields.push("eligibilityResult");
  if (existing.isActive && !incoming.isActive) {
    return { type: "closed", changedFields: programChangedFields, notificationEligible: false };
  }
  if (!existing.isActive && incoming.isActive) {
    return { type: "reopened", changedFields: programChangedFields, notificationEligible: true };
  }

  const changedFields: string[] = [];
  changedFields.push(...programChangedFields);
  if (existing.contentHash !== incoming.contentHash) changedFields.push("contentHash");
  if (!sameDate(existing.deadline, incoming.deadline)) changedFields.push("deadline");
  if (!sameText(existing.eligibility, incoming.eligibility)) changedFields.push("eligibility");
  if (!sameText(existing.location, incoming.location)) changedFields.push("location");
  if (existing.applyUrl !== incoming.applyUrl) changedFields.push("applyUrl");

  return changedFields.length
    ? { type: "updated", changedFields, notificationEligible: true }
    : { type: "unchanged", changedFields, notificationEligible: false };
}
