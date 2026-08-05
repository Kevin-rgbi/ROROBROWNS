import { describe, expect, it } from "vitest";
import { createContentHash } from "@/lib/deduplication";
import { classifyOpportunityChange } from "@/lib/refresh/change-detection";

const existing = {
  contentHash: "hash-1",
  deadline: new Date("2027-01-15T05:00:00Z"),
  eligibility: "Current undergraduate",
  location: "New York, NY",
  applyUrl: "https://example.edu/apply",
  isActive: true,
};

describe("refresh change detection", () => {
  it("classifies identical observations as unchanged", () => {
    expect(classifyOpportunityChange(existing, { ...existing })).toEqual({
      type: "unchanged",
      changedFields: [],
      notificationEligible: false,
    });
  });

  it.each([
    ["deadline", { deadline: new Date("2027-01-20T05:00:00Z") }],
    ["eligibility", { eligibility: "Sophomores and juniors" }],
    ["location", { location: "Remote" }],
    ["applyUrl", { applyUrl: "https://example.edu/new-application" }],
  ] as const)("treats a changed %s as material", (field, patch) => {
    expect(classifyOpportunityChange(existing, { ...existing, ...patch })).toEqual({
      type: "updated",
      changedFields: [field],
      notificationEligible: true,
    });
  });

  it("classifies reopened and explicitly closed opportunities", () => {
    expect(classifyOpportunityChange({ ...existing, isActive: false }, existing).type).toBe("reopened");
    expect(classifyOpportunityChange(existing, { ...existing, isActive: false })).toEqual({
      type: "closed",
      changedFields: ["isActive"],
      notificationEligible: false,
    });
  });

  it("detects reopened program states, deadline extensions, and cohort changes", () => {
    const closed = { ...existing, isActive: false, programApplicationState: "closed" as const, cohortYear: 2026, applicationDeadline: new Date("2026-08-01") };
    const reopened = { ...closed, isActive: true, programApplicationState: "open" as const, cohortYear: 2027, applicationDeadline: new Date("2027-09-01") };
    const result = classifyOpportunityChange(closed, reopened);
    expect(result.type).toBe("reopened");
    expect(result.changedFields).toEqual(expect.arrayContaining(["programApplicationState", "cohortYear", "applicationDeadline"]));
  });

  it("normalizes description formatting before content comparison", () => {
    const base = {
      company: "Official Program",
      position: "Software Intern",
      description: "Build <strong>scientific</strong> software.",
      location: "Remote",
      sourceName: "Source A",
      sourceType: "custom-html" as const,
      sourceUrl: "https://example.edu/programs",
      applyUrl: "https://example.edu/apply",
    };
    const reformatted = {
      ...base,
      description: "Build scientific software.",
      sourceName: "Source B",
      sourceUrl: "https://example.org/programs",
    };

    expect(createContentHash(base)).toBe(createContentHash(reformatted));
  });
});
