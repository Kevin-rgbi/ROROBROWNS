type RefreshRunLike = {
  insertedCount: number;
  updatedCount: number;
  summary: Record<string, unknown>;
};

function count(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

export function refreshRunBreakdown(run: RefreshRunLike) {
  return {
    newCount: run.insertedCount,
    updatedCount: run.updatedCount,
    reopenedCount: count(run.summary.reopenedCount),
    unchangedCount: count(run.summary.unchangedCount),
    notificationCandidateCount: count(run.summary.notificationCandidateCount),
  };
}
