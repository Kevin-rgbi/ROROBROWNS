import { describe, expect, it } from "vitest";
import { analyzeOpportunity } from "@/lib/classification";
import type { OpportunityInput } from "@/lib/domain";
import { DEFAULT_SEARCH_PROFILE } from "@/lib/search-profile/defaults";

const now = new Date("2026-07-20T12:00:00Z");
const verifiedSummerInternship: OpportunityInput & { isActive: boolean; lastVerified: Date; missingCheckCount: number } = {
  company: "Fixture AI",
  position: "Software Engineering Intern",
  description: "Summer 2027 paid software engineering internship for freshmen and sophomores who are currently enrolled. Must be authorized to work in the United States. Start date: June 1, 2027. End date: August 10, 2027. The program is 10 weeks and 40 hours per week. Fully remote in the United States.",
  location: "Remote, United States",
  remoteStatus: "Remote",
  employmentType: "Internship",
  opportunityType: "Internship",
  semester: "Summer 2027",
  programYear: 2027,
  requiredGraduationYear: "2029",
  freshmanEligible: true,
  sophomoreEligible: true,
  paid: true,
  sourceName: "Fixture",
  sourceType: "custom-json",
  sourceUrl: "https://example.com/jobs",
  applyUrl: "https://example.com/jobs/1/apply",
  isActive: true,
  lastVerified: now,
  missingCheckCount: 0,
};

describe("final opportunity classification", () => {
  it("only places fully verified, eligible, student-compatible roles in APPLY NOW", () => {
    const result = analyzeOpportunity(verifiedSummerInternship, now, DEFAULT_SEARCH_PROFILE);
    expect(result.finalClassification).toBe("APPLY NOW");
    expect(result.missingInformation).toEqual([]);
    expect(result.canRemainEnrolledFullTime).toBe(true);
  });

  it("sends an explicit 2028 graduation requirement to manual review without changing the profile", () => {
    const result = analyzeOpportunity({
      ...verifiedSummerInternship,
      company: "Palantir",
      position: "Software Engineer, Internship — Defense Tech",
      requiredGraduationYear: "2028",
      description: `${verifiedSummerInternship.description} This must be your final internship before graduating.`,
    }, now, DEFAULT_SEARCH_PROFILE);
    expect(result.finalClassification).toBe("NEEDS VERIFICATION");
    expect(result.graduationYearEligibility).toBe("Needs verification");
    expect(result.manualReviewNeeded).toBe(true);
    expect(result.manualReviewReason).toBe("Kevin’s official graduation date is May 2029, although accelerated graduation may be possible.");
    expect(DEFAULT_SEARCH_PROFILE.expectedGraduationYear).toBe(2029);
  });

  it("rejects graduation-mismatched roles that are not high-value technical targets", () => {
    const result = analyzeOpportunity({
      ...verifiedSummerInternship,
      position: "Governance, Risk, and Compliance Intern",
      requiredGraduationYear: "2026",
    }, now, DEFAULT_SEARCH_PROFILE);
    expect(result.finalClassification).toBe("REJECT");
  });

  it("marks full-time academic-semester roles as student-incompatible", () => {
    const result = analyzeOpportunity({
      ...verifiedSummerInternship,
      semester: "Fall 2026",
      programYear: 2026,
      remoteStatus: "On-site",
      location: "New York, NY",
      description: "Fall 2026 software engineering internship for freshmen graduating in 2029. Must be authorized to work in the United States. Full-time, 40 hours per week, five days a week on-site. September 1, 2026 through December 15, 2026.",
    }, now, DEFAULT_SEARCH_PROFILE);
    expect(result.finalClassification).toBe("STUDENT-INCOMPATIBLE");
    expect(result.canRemainEnrolledFullTime).toBe(false);
  });

  it("never treats important missing facts as positive assumptions", () => {
    const result = analyzeOpportunity({
      ...verifiedSummerInternship,
      description: "Summer 2027 AI internship for undergraduate students.",
      requiredGraduationYear: null,
      freshmanEligible: false,
      sophomoreEligible: false,
    }, now, DEFAULT_SEARCH_PROFILE);
    expect(result.finalClassification).toBe("NEEDS VERIFICATION");
    expect(result.missingInformation).toEqual(expect.arrayContaining(["Graduation-year eligibility", "Start date", "Weekly hours", "Work authorization"]));
  });

  it("classifies a relevant application opening within 90 days as APPLY SOON", () => {
    const result = analyzeOpportunity({
      ...verifiedSummerInternship,
      description: `${verifiedSummerInternship.description} Applications open: August 15, 2026.`,
    }, now, DEFAULT_SEARCH_PROFILE);
    expect(result.finalClassification).toBe("APPLY SOON");
  });
});
