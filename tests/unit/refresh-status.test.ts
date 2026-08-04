import { describe, expect, it } from "vitest";
import { describeRefreshSchedule, describeRefreshStatus, formatRefreshTimestamp } from "@/lib/refresh/status";

describe("refresh status labels", () => {
  it("distinguishes one unavailable source from a failed refresh", () => {
    expect(describeRefreshStatus("completed_with_errors", 1)).toBe("Completed · 1 source unavailable");
  });

  it("pluralizes multiple unavailable sources", () => {
    expect(describeRefreshStatus("completed_with_errors", 3)).toBe("Completed · 3 sources unavailable");
  });

  it("keeps terminal and in-progress labels concise", () => {
    expect(describeRefreshStatus("completed", 0)).toBe("Completed");
    expect(describeRefreshStatus("failed", 1)).toBe("Failed");
    expect(describeRefreshStatus("running", 0)).toBe("Running");
  });

  it("describes the daily refresh in Eastern time", () => {
    expect(describeRefreshSchedule()).toBe("Runs daily at 4:00 AM Eastern");
  });

  it("displays summer refresh timestamps in Eastern daylight time", () => {
    expect(formatRefreshTimestamp(new Date("2026-08-04T16:06:05.000Z"))).toBe("8/4/2026, 12:06:05 PM");
  });

  it("displays winter refresh timestamps in Eastern standard time", () => {
    expect(formatRefreshTimestamp(new Date("2026-01-04T17:06:05.000Z"))).toBe("1/4/2026, 12:06:05 PM");
  });
});
