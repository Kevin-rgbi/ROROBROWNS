import { describe, expect, it, vi } from "vitest";
import type { ProgramFacts } from "@/lib/programs/extraction";
import { maybeExtractProgramWithQwen } from "@/lib/ai/program-extraction";

const facts = (confidence: number): ProgramFacts => ({
  title: "Student Innovation Program",
  description: "A program for students.",
  applicationOpenDate: null,
  applicationDeadline: null,
  priorityDeadline: null,
  programStartDate: null,
  programEndDate: null,
  interviewDate: null,
  infoSessionDate: null,
  rollingAdmissions: null,
  programApplicationState: "uncertain",
  commitmentHoursPerWeek: null,
  programDurationText: null,
  compensationType: null,
  stipendAmount: null,
  prizeAmount: null,
  fundingAmount: null,
  applicationFee: null,
  contactInformation: null,
  requiresResume: null,
  requiresCv: null,
  requiresEssay: null,
  requiresRecommendation: null,
  requiresPortfolio: null,
  requiresVideo: null,
  requiresTranscript: null,
  cohortName: null,
  cohortYear: null,
  eligibilitySummary: null,
  educationLevels: [],
  eligibleGraduationYears: [],
  citizenshipRequirement: null,
  visaSponsorship: null,
  ageRequirement: null,
  careerStage: [],
  disciplineTags: [],
  sectorTags: [],
  remoteStatus: "Unspecified",
  locationType: null,
  geographicRestrictions: [],
  officialApplicationUrl: null,
  expressionOfInterestUrl: null,
  officialProgramUrl: "https://programs.example.edu/student-innovation",
  parsedDates: [],
  parserConfidence: confidence,
});

describe("Qwen program fallback", () => {
  it("is skipped when deterministic extraction is confident", async () => {
    const extractor = vi.fn();
    const result = await maybeExtractProgramWithQwen({ facts: facts(0.9), linkCandidates: [] }, extractor);
    expect(extractor).not.toHaveBeenCalled();
    expect(result).toEqual(facts(0.9));
  });

  it("cannot introduce a URL that was not discovered on the official page", async () => {
    const extractor = vi.fn().mockResolvedValue({
      eligibilitySummary: "Current undergraduate students.",
      officialApplicationUrl: "https://invented.example/apply",
    });
    const result = await maybeExtractProgramWithQwen({
      facts: facts(0.5),
      linkCandidates: [{ label: "Application form", url: "https://programs.example.edu/form" }],
    }, extractor);
    expect(result.eligibilitySummary).toBe("Current undergraduate students.");
    expect(result.officialApplicationUrl).toBeNull();
  });
});
