import { describe, expect, it } from "vitest";
import { scoreOpportunity } from "@/lib/scoring";
import type { OpportunityInput } from "@/lib/domain";
import { DEFAULT_SEARCH_PROFILE } from "@/lib/search-profile/defaults";

const opportunity: OpportunityInput = {
  company: "Health AI Studio", position: "Software Engineering Intern", description: "Summer 2027 healthcare AI product research. Freshmen and sophomores welcome. Founder experience valued.",
  location: "New York, NY", remoteStatus: "Hybrid", opportunityType: "Internship", semester: "Summer 2027",
  freshmanEligible: true, sophomoreEligible: true, minimumGpa: null, paid: true,
  sourceName: "Fixture", sourceType: "custom-json", sourceUrl: "https://example.com/jobs", applyUrl: "https://example.com/jobs/1",
};

describe("match scoring", () => {
  it("scores a fully eligible computational-oncology software role above the alert threshold", () => {
    const result = scoreOpportunity({
      ...opportunity,
      company: "Memorial Sloan Kettering Cancer Center",
      position: "Computational Oncology Software Engineering Intern",
      description: "Summer 2027 paid software engineering internship for freshmen and sophomores who are currently enrolled and graduating in 2029. Build Python machine-learning models from cancer genomics and clinical data, own a production research tool, and work with a faculty mentor. Present a poster and contribute to a publication. The 10-week program runs June 1, 2027 through August 10, 2027 and provides a stipend, housing, and travel support. Must be authorized to work in the United States.",
      requiredGraduationYear: "2029",
      eligibility: "Current full-time undergraduate students graduating in 2029.",
    }, new Date("2026-06-29"));

    expect(result.score).toBeGreaterThanOrEqual(85);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.reasons.some((item) => item.code === "computational-biomedical")).toBe(true);
  });

  it("adds bounded documented category explanations", () => {
    const result = scoreOpportunity(opportunity, new Date("2026-06-29"));
    expect(result.score).toBeGreaterThan(0);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.reasons.some((item) => item.code === "technical-alignment")).toBe(true);
    expect(result.reasons.every((item) => item.label.length > 0)).toBe(true);
  });

  it("hard-filters passed deadlines and graduate-only roles before keyword scoring", () => {
    const result = scoreOpportunity({ ...opportunity, deadline: new Date("2025-01-01"), description: "PhD enrollment required" }, new Date("2026-06-29"));
    expect(result.score).toBe(0);
    expect(result.reasons[0]).toEqual(expect.objectContaining({ code: "eligibility-not-eligible" }));
    expect(result.reasons.map((item) => item.label)).toEqual(expect.arrayContaining(["Application deadline has passed", "Requires graduate, PhD, JD, MD, or MBA enrollment"]));
    expect(result.reasons.some((item) => item.code === "target-subject")).toBe(false);
  });

  it("does not let keyword overlap rescue hard-ineligible roles", () => {
    const result = scoreOpportunity({
      ...opportunity,
      position: "AI Software Engineering Fellowship",
      description: "Machine learning, data science, product engineering, and artificial intelligence. UK only. Must be enrolled at a Polish university.",
      location: "London, United Kingdom",
      remoteStatus: "On-site",
      opportunityType: "Fellowship",
    }, new Date("2026-06-29"));
    expect(result.score).toBe(0);
    expect(result.reasons.map((item) => item.label)).toEqual(expect.arrayContaining(["Geographic eligibility is outside the search profile"]));
    expect(result.reasons.some((item) => item.code === "target-subject")).toBe(false);
  });

  it("hard-gates long rigid commitments before fit scoring", () => {
    const result = scoreOpportunity({ ...opportunity, description: `${opportunity.description} Must commit to one year.` }, new Date("2026-06-29"));
    expect(result.score).toBe(0);
    expect(result.reasons).toContainEqual(expect.objectContaining({ code: "student-incompatible", points: 0 }));
  });

  it("changes relevance when the search profile changes", () => {
    const quantumProfile = {
      ...DEFAULT_SEARCH_PROFILE,
      homeLocation: "Boston",
      locationPreferences: ["Boston"],
      targetTerms: ["Spring 2030"],
      targetRoles: ["Quantum Computing Fellow"],
      interests: ["quantum computing"],
      skills: ["quantum algorithms"],
      opportunityTypes: ["Fellowship"],
    };
    const result = scoreOpportunity(opportunity, new Date("2026-06-29"), quantumProfile);
    expect(result.reasons.some((item) => item.code === "technical-alignment")).toBe(false);
    expect(result.score).toBeLessThan(scoreOpportunity(opportunity, new Date("2026-06-29")).score);
  });

  it("does not award computational biomedical points to generic wet-lab work", () => {
    const wetLab = scoreOpportunity({
      ...opportunity,
      position: "Cancer Biology Summer Research Assistant",
      description: "Paid summer undergraduate program performing cell culture, pipetting, tissue staining, and mouse handling in an oncology laboratory.",
    }, new Date("2026-06-29"));
    const software = scoreOpportunity({
      ...opportunity,
      description: `${opportunity.description} Build and own a production Python service with a technical mentor and present the result.`,
    }, new Date("2026-06-29"));

    expect(wetLab.reasons.some((item) => item.code === "computational-biomedical")).toBe(false);
    expect(software.score).toBeGreaterThan(wetLab.score);
  });

  it("keeps unknown GPA and citizenship requirements reviewable instead of hard-rejecting them", () => {
    const result = scoreOpportunity({ ...opportunity, minimumGpa: null, eligibility: null }, new Date("2026-06-29"));
    expect(result.score).toBeGreaterThan(0);
    expect(result.reasons[0]?.code).not.toBe("eligibility-not-eligible");
  });
});
