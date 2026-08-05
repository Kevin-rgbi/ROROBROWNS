import { describe, expect, it } from "vitest";
import type { OpportunityInput } from "@/lib/domain";
import { scoreProgramOpportunity } from "@/lib/scoring/program";
import { DEFAULT_SEARCH_PROFILE } from "@/lib/search-profile/defaults";

const now = new Date("2026-08-04T12:00:00Z");
const base: OpportunityInput = {
  company: "Memorial Sloan Kettering",
  position: "Healthcare AI Undergraduate Research Fellowship",
  description: "Current undergraduate students build Python machine learning tools for cancer research with faculty mentorship and present a poster.",
  category: "research",
  subtype: "fellowship",
  educationLevels: ["undergraduate"],
  programApplicationState: "open",
  applicationDeadline: new Date("2026-09-15T00:00:00Z"),
  commitmentHoursPerWeek: 10,
  location: "New York, NY",
  remoteStatus: "Hybrid",
  sourceName: "Official programs",
  sourceType: "custom-html",
  sourceKind: "program_page",
  sourceUrl: "https://mskcc.org/programs",
  applyUrl: "https://mskcc.org/apply",
};

describe("category-aware program scoring", () => {
  it("values research, healthcare, mentorship, and feasible logistics", () => {
    const result = scoreProgramOpportunity(base, DEFAULT_SEARCH_PROFILE, now);
    expect(result.total).toBeGreaterThanOrEqual(70);
    expect(result.breakdown.fitScore).toBeGreaterThan(0);
    expect(result.reasons.some((item) => item.code === "program-research-fit")).toBe(true);
  });

  it("assigns funding value to scholarships and grants", () => {
    const result = scoreProgramOpportunity({
      ...base,
      position: "Student Technology Scholarship",
      category: "funding",
      subtype: "scholarship",
      stipendAmount: "$10,000",
    }, DEFAULT_SEARCH_PROFILE, now);
    expect(result.breakdown.fundingValueScore).toBeGreaterThan(0);
  });

  it("scores hard-ineligible programs at zero despite keyword overlap", () => {
    const result = scoreProgramOpportunity({
      ...base,
      description: "AI machine learning software data science. Canadian citizens residing in Canada only.",
      citizenshipRequirement: "Canadian citizens only",
      geographicRestrictions: ["Canada only"],
      location: "Toronto, Canada",
      remoteStatus: "On-site",
    }, DEFAULT_SEARCH_PROFILE, now);
    expect(result.total).toBe(0);
    expect(result.reasons[0].code).toBe("program-ineligible");
  });

  it("reduces application feasibility for many required materials and a fee", () => {
    const simple = scoreProgramOpportunity(base, DEFAULT_SEARCH_PROFILE, now);
    const heavy = scoreProgramOpportunity({
      ...base,
      requiresEssay: true,
      requiresRecommendation: true,
      requiresPortfolio: true,
      requiresVideo: true,
      requiresTranscript: true,
      applicationFee: "$75",
    }, DEFAULT_SEARCH_PROFILE, now);
    expect(heavy.breakdown.applicationEffortScore).toBeLessThan(simple.breakdown.applicationEffortScore);
    expect(heavy.total).toBeLessThan(simple.total);
  });
});
