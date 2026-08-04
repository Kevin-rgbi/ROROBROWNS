export type RefreshStatus = "running" | "completed" | "completed_with_errors" | "failed";

export function describeRefreshSchedule() {
  return "Runs daily at 4:00 AM Eastern";
}

export function formatRefreshTimestamp(timestamp: Date) {
  return timestamp.toLocaleString("en-US", { timeZone: "America/New_York" });
}

export function describeRefreshStatus(status: RefreshStatus, errorCount: number) {
  if (status === "completed_with_errors") {
    return `Completed · ${errorCount} ${errorCount === 1 ? "source" : "sources"} unavailable`;
  }
  if (status === "completed") return "Completed";
  if (status === "failed") return "Failed";
  return "Running";
}
