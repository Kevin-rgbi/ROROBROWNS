import { z } from "zod";
import { CLASS_YEARS } from "@/lib/domain";

const conciseString = z.string().trim().min(1).max(1_500);
const stringList = z.array(z.string().trim().min(1).max(200)).max(20);

export const searchProfileSchema = z.object({
  name: z.string().trim().min(1).max(100),
  profileSummary: z.string().trim().min(1).max(2_000),
  currentUndergraduate: z.boolean(),
  currentClassYear: z.enum(CLASS_YEARS).default("Freshman"),
  expectedGraduationYear: z.number().int().min(2026).max(2035).default(2029),
  gpa: z.number().min(0).max(4.5).nullable(),
  usWorkAuthorized: z.boolean().default(true),
  usCitizen: z.boolean().default(true),
  veteran: z.boolean().default(false),
  securityClearance: z.boolean().default(false),
  homeLocation: z.string().trim().min(1).max(200),
  locationPreferences: stringList,
  targetTerms: stringList,
  targetRoles: stringList,
  interests: stringList,
  skills: stringList,
  experienceHighlights: stringList,
  opportunityTypes: stringList,
});

export const resumeReviewSchema = z.object({
  overallScore: z.number().int().min(0).max(100).describe("Overall readiness score for competitive undergraduate opportunities."),
  overallAssessment: conciseString.describe("A candid markdown summary grounded only in the resume."),
  strengths: z.array(conciseString).min(2).max(8),
  gaps: z.array(conciseString).min(1).max(8),
  recruiterSignals: z.array(conciseString).min(1).max(8),
  bulletRewrites: z.array(z.object({
    original: z.string().trim().min(1).max(1_000),
    improved: z.string().trim().min(1).max(1_000),
    rationale: z.string().trim().min(1).max(500),
  })).max(8),
  nextSteps: z.array(conciseString).min(2).max(8),
  profileProposal: searchProfileSchema.describe("A complete replacement search profile inferred from the resume and current profile without fabricating experience."),
});

export const resumeReviewRequestSchema = z.object({
  resumeText: z.string().trim().min(300).max(50_000),
  focus: z.string().trim().max(500).optional(),
});

export const searchProfileUpdateSchema = z.object({
  profile: searchProfileSchema,
  reviewId: z.string().uuid().optional(),
});

export type ResumeReview = z.infer<typeof resumeReviewSchema>;
