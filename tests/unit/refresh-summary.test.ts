import { describe, expect, it } from "vitest";
import { refreshRunBreakdown } from "@/lib/refresh/summary";

describe("refresh run summary formatting", () => {
  it("reports material and unchanged observations separately", () => {
    expect(refreshRunBreakdown({
      insertedCount: 4,
      updatedCount: 3,
      summary: { reopenedCount: 2, unchangedCount: 41, notificationCandidateCount: 6 },
    })).toEqual({ newCount: 4, updatedCount: 3, reopenedCount: 2, unchangedCount: 41, notificationCandidateCount: 6 });
  });

  it("remains compatible with refresh runs created before expanded summaries", () => {
    expect(refreshRunBreakdown({ insertedCount: 1, updatedCount: 7, summary: {} })).toEqual({
      newCount: 1,
      updatedCount: 7,
      reopenedCount: 0,
      unchangedCount: 0,
      notificationCandidateCount: 0,
    });
  });
});
