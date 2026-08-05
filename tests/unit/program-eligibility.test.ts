import { describe, expect, it } from "vitest";
import type { OpportunityInput } from "@/lib/domain";
import { evaluateProgramEligibility } from "@/lib/eligibility/program";
import { DEFAULT_SEARCH_PROFILE } from "@/lib/search-profile/defaults";

const base: OpportunityInput = {
  company: "Example University",
  position: "Undergraduate Innovation Fellowship",
  description: "Current undergraduate students may apply.",
  category: "research",
  subtype: "fellowship",
  educationLevels: ["undergraduate"],
  programApplicationState: "open",
  applicationDeadline: new Date("2026-09-15T00:00:00Z"),
  location: "New York, NY",
  remoteStatus: "Hybrid",
  sourceName: "Official programs",
  sourceType: "custom-html",
  sourceKind: "program_page",
  sourceUrl: "https://example.edu/programs",
  applyUrl: "https://example.edu/apply",
};

describe("program eligibility", () => {
  it("accepts current-undergraduate research programs", () => {
    expect(evaluateProgramEligibility(base, DEFAULT_SEARCH_PROFILE, new Date("2026-08-04")).status).toBe("eligible");
  });

  it("does not invent a degree requirement for founder programs", () => {
    const result = evaluateProgramEligibility({
      ...base,
      category: "entrepreneurship",
      subtype: "founder_program",
      description: "Student founders and teams with no degree requirement may apply.",
      educationLevels: ["no_degree_requirement"],
    }, DEFAULT_SEARCH_PROFILE, new Date("2026-08-04"));
    expect(result.status).toBe("eligible");
    expect(result.reasons.join(" ")).not.toMatch(/degree required/i);
  });

  it("hard-rejects citizenship and geography contradictions before scoring", () => {
    const result = evaluateProgramEligibility({
      ...base,
      citizenshipRequirement: "Canadian citizens only.",
      geographicRestrictions: ["Must reside in Canada"],
      description: "Open only to Canadian citizens residing in Canada.",
      location: "Toronto, Canada",
      remoteStatus: "On-site",
    }, DEFAULT_SEARCH_PROFILE, new Date("2026-08-04"));
    expect(result.status).toBe("ineligible");
    expect(result.reasons.join(" ")).toMatch(/citizen|geographic|canada/i);
  });

  it("keeps explicit 2028 graduation requirements in manual review", () => {
    const result = evaluateProgramEligibility({ ...base, eligibleGraduationYears: [2028] }, DEFAULT_SEARCH_PROFILE, new Date("2026-08-04"));
    expect(result.status).toBe("uncertain");
    expect(result.missingInformation.join(" ")).toMatch(/2028|graduation/i);
  });

  it("hard-filters university-affiliation restrictions", () => {
    const result = evaluateProgramEligibility({ ...base, description: "Current NYU students only may apply." }, DEFAULT_SEARCH_PROFILE, new Date("2026-08-04"));
    expect(result.status).toBe("ineligible");
    expect(result.reasons[0]).toMatch(/NYU-affiliated/);
  });
});
