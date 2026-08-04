import { describe, expect, it } from "vitest";
import { resumeReviewRequestSchema, resumeReviewSchema } from "@/lib/ai/resume-schema";
import { DEFAULT_SEARCH_PROFILE } from "@/lib/search-profile/defaults";

describe("Qwen resume review validation", () => {
  it("accepts a complete structured review", () => {
    const result = resumeReviewSchema.safeParse({
      overallScore: 82,
      overallAssessment: "Strong technical evidence with room for clearer outcomes.",
      strengths: ["Clear technical ownership", "Relevant project work"],
      gaps: ["Several bullets lack measurable outcomes"],
      recruiterSignals: ["Shows initiative through product delivery"],
      bulletRewrites: [{ original: "Built an app", improved: "Built and shipped an app used by [metric] users", rationale: "Adds outcome context without inventing a number" }],
      nextSteps: ["Add verified metrics", "Tailor the skills section"],
      profileProposal: DEFAULT_SEARCH_PROFILE,
    });
    expect(result.success).toBe(true);
  });

  it("rejects resume text that is too short", () => {
    expect(resumeReviewRequestSchema.safeParse({ resumeText: "Too short" }).success).toBe(false);
  });
});
