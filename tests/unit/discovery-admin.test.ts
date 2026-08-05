import { describe, expect, it } from "vitest";
import {
  discoveryQueryPatchSchema,
  discoveryReviewPatchSchema,
  missedOpportunityPatchSchema,
  opportunityQuerySchema,
} from "@/lib/validation/schemas";

describe("discovery administration validation", () => {
  it("accepts bounded query controls and rejects arbitrary fields", () => {
    expect(discoveryQueryPatchSchema.parse({ enabled: true, refreshIntervalHours: 168, allowedDomains: ["hunter.cuny.edu"] })).toEqual({
      enabled: true,
      refreshIntervalHours: 168,
      allowedDomains: ["hunter.cuny.edu"],
    });
    expect(discoveryQueryPatchSchema.safeParse({ refreshIntervalHours: 1 }).success).toBe(false);
    expect(discoveryQueryPatchSchema.safeParse({ query: "site:anywhere.example" }).success).toBe(false);
  });

  it("validates review and coverage-resolution actions", () => {
    expect(discoveryReviewPatchSchema.safeParse({ status: "resolved", resolutionNotes: "Verified" }).success).toBe(true);
    expect(discoveryReviewPatchSchema.safeParse({ status: "deleted" }).success).toBe(false);
    expect(missedOpportunityPatchSchema.safeParse({ resolved: true, resolutionNotes: "Added source" }).success).toBe(true);
  });

  it("supports category and subtype feed filters", () => {
    const result = opportunityQuerySchema.parse({ category: "entrepreneurship", subtype: "accelerator" });
    expect(result.category).toBe("entrepreneurship");
    expect(result.subtype).toBe("accelerator");
  });
});
