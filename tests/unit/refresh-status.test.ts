import { describe, expect, it } from "vitest";
import { describeRefreshSchedule, describeRefreshStatus } from "@/lib/refresh/status";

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
});
