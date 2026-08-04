export type OpportunityChangeType = "new" | "unchanged" | "updated" | "reopened" | "closed";

export type OpportunityChangeComparable = {
  contentHash: string;
  deadline: Date | null;
  eligibility: string | null;
  location: string | null;
  applyUrl: string;
  isActive: boolean;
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
  if (existing.isActive && !incoming.isActive) {
    return { type: "closed", changedFields: ["isActive"], notificationEligible: false };
  }
  if (!existing.isActive && incoming.isActive) {
    return { type: "reopened", changedFields: ["isActive"], notificationEligible: true };
  }

  const changedFields: string[] = [];
  if (existing.contentHash !== incoming.contentHash) changedFields.push("contentHash");
  if (!sameDate(existing.deadline, incoming.deadline)) changedFields.push("deadline");
  if (!sameText(existing.eligibility, incoming.eligibility)) changedFields.push("eligibility");
  if (!sameText(existing.location, incoming.location)) changedFields.push("location");
  if (existing.applyUrl !== incoming.applyUrl) changedFields.push("applyUrl");

  return changedFields.length
    ? { type: "updated", changedFields, notificationEligible: true }
    : { type: "unchanged", changedFields, notificationEligible: false };
}
