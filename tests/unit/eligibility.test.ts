import { describe, expect, it } from "vitest";
import { evaluateEligibility } from "@/lib/eligibility";
import type { OpportunityInput } from "@/lib/domain";
import { DEFAULT_SEARCH_PROFILE } from "@/lib/search-profile/defaults";

const baseOpportunity: OpportunityInput = {
  company: "Fixture",
  position: "Software Engineering Intern",
  description: "Summer 2027 internship for undergraduate students.",
  location: "New York, NY",
  remoteStatus: "Hybrid",
  opportunityType: "Internship",
  semester: "Summer 2027",
  sourceName: "Fixture",
  sourceType: "custom-json",
  sourceUrl: "https://example.com/jobs",
  applyUrl: "https://example.com/apply",
  freshmanEligible: true,
  sophomoreEligible: true,
};

describe("eligibility evaluation", () => {
  it("keeps explicit 2028 graduation requirements for manual review", () => {
    const result = evaluateEligibility(
      { ...baseOpportunity, requiredGraduationYear: "Class of 2027 or 2028" },
      new Date("2026-07-20"),
      { ...DEFAULT_SEARCH_PROFILE, expectedGraduationYear: 2029 },
    );
    expect(result.status).toBe("Eligibility unclear");
    expect(result.hardReasons).not.toContain("Requires graduation in 2027 or 2028");
    expect(result.reasons).toContain("Graduation years: 2027 or 2028");
  });

  it("does not label explicit internships as research just because the text says research", () => {
    const result = evaluateEligibility(
      { ...baseOpportunity, position: "AI Builder Intern", description: "This isn't a research internship. Freshmen and sophomores welcome." },
      new Date("2026-07-20"),
      DEFAULT_SEARCH_PROFILE,
    );
    expect(result.status).not.toBe("Not eligible");
    expect(result.eligibleClassYears).toEqual(expect.arrayContaining(["Freshman", "Sophomore"]));
  });

  it("flags impossible date ordering for manual review", () => {
    const staleDateOpportunity = { ...baseOpportunity, datePosted: new Date("2026-07-09"), dateDiscovered: new Date("2026-06-30") };
    const result = evaluateEligibility(
      staleDateOpportunity,
      new Date("2026-07-20"),
      DEFAULT_SEARCH_PROFILE,
    );
    expect(result.status).toBe("Eligibility unclear");
    expect(result.dateWarnings[0]).toContain("after discovery");
  });

  it("hard-filters veteran-only programs when the profile is not a veteran", () => {
    const result = evaluateEligibility(
      { ...baseOpportunity, description: "Veterans only fellowship for military service members." },
      new Date("2026-07-20"),
      { ...DEFAULT_SEARCH_PROFILE, veteran: false },
    );
    expect(result.status).toBe("Not eligible");
    expect(result.reasons).toContain("Requires veteran or military status");
  });
});
