import { z } from "zod";
import {
  APPLICATION_STATUSES,
  CLASS_YEARS,
  DISCOVERY_CHANNELS,
  ELIGIBILITY_STATUSES,
  FINAL_CLASSIFICATIONS,
  KEYWORD_CATEGORIES,
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_SUBTYPES,
  OPPORTUNITY_TYPES,
  PARSED_DATE_TYPES,
  PROGRAM_APPLICATION_STATES,
  PROGRAM_ELIGIBILITY_STATUSES,
  REMOTE_STATUSES,
  SOURCE_KINDS,
  SOURCE_TYPES,
} from "@/lib/domain";

const optionalDate = z.preprocess(
  (value) => (typeof value === "string" || typeof value === "number" ? new Date(value) : value),
  z.date().nullable().optional(),
);

const shortStringArray = z.array(z.string().trim().min(1).max(200)).max(50).optional();
const yearArray = z.array(z.number().int().min(2020).max(2100)).max(30).optional();
const optionalProgramAmount = z.string().trim().max(200).nullable().optional();
const optionalRequirement = z.boolean().nullable().optional();

const parsedOpportunityDateSchema = z.object({
  value: z.string().datetime().nullable(),
  type: z.enum(PARSED_DATE_TYPES),
  confidence: z.number().min(0).max(1),
  sourceText: z.string().max(500),
});

const programEligibilityResultSchema = z.object({
  status: z.enum(PROGRAM_ELIGIBILITY_STATUSES),
  reasons: z.array(z.string().max(500)).max(30),
  missingInformation: z.array(z.string().max(500)).max(30),
  confidence: z.number().min(0).max(1),
});

const opportunityScoreBreakdownSchema = z.object({
  total: z.number().min(0).max(100),
  fitScore: z.number().min(0).max(100),
  eligibilityScore: z.number().min(0).max(100),
  urgencyScore: z.number().min(0).max(100),
  strategicValueScore: z.number().min(0).max(100),
  fundingValueScore: z.number().min(0).max(100),
  logisticsScore: z.number().min(0).max(100),
  applicationEffortScore: z.number().min(0).max(100),
  reasons: z.array(z.string().max(500)).max(30),
  concerns: z.array(z.string().max(500)).max(30),
});

export const opportunityInputSchema = z.object({
  externalId: z.string().max(500).nullable().optional(),
  company: z.string().trim().min(1).max(200),
  position: z.string().trim().min(1).max(300),
  description: z.string().max(250_000).default(""),
  shortDescription: z.string().max(1_000).nullable().optional(),
  location: z.string().max(300).nullable().optional(),
  remoteStatus: z.enum(REMOTE_STATUSES).default("Unspecified"),
  employmentType: z.string().max(100).nullable().optional(),
  opportunityType: z.enum(OPPORTUNITY_TYPES).default("Other"),
  category: z.enum(OPPORTUNITY_CATEGORIES).nullable().optional(),
  subtype: z.enum(OPPORTUNITY_SUBTYPES).nullable().optional(),
  semester: z.string().max(100).nullable().optional(),
  programYear: z.number().int().min(2020).max(2100).nullable().optional(),
  requiredGraduationYear: z.string().max(100).nullable().optional(),
  requiredMajor: z.string().max(500).nullable().optional(),
  minimumGpa: z.number().min(0).max(4.5).nullable().optional(),
  eligibility: z.string().max(2_000).nullable().optional(),
  freshmanEligible: z.boolean().default(false),
  sophomoreEligible: z.boolean().default(false),
  deadline: optionalDate,
  applicationOpenDate: optionalDate,
  applicationDeadline: optionalDate,
  priorityDeadline: optionalDate,
  rollingAdmissions: z.boolean().nullable().optional(),
  programStartDate: optionalDate,
  programEndDate: optionalDate,
  interviewDate: optionalDate,
  infoSessionDate: optionalDate,
  commitmentHoursPerWeek: z.number().min(0).max(168).nullable().optional(),
  programDurationText: z.string().max(300).nullable().optional(),
  compensationType: z.string().max(200).nullable().optional(),
  stipendAmount: optionalProgramAmount,
  prizeAmount: optionalProgramAmount,
  fundingAmount: optionalProgramAmount,
  applicationFee: optionalProgramAmount,
  contactInformation: z.string().max(500).nullable().optional(),
  requiresResume: optionalRequirement,
  requiresCv: optionalRequirement,
  requiresEssay: optionalRequirement,
  requiresRecommendation: optionalRequirement,
  requiresPortfolio: optionalRequirement,
  requiresVideo: optionalRequirement,
  requiresTranscript: optionalRequirement,
  cohortName: z.string().max(200).nullable().optional(),
  cohortYear: z.number().int().min(2020).max(2100).nullable().optional(),
  programApplicationState: z.enum(PROGRAM_APPLICATION_STATES).nullable().optional(),
  officialApplicationUrl: z.url().max(2_000).nullable().optional(),
  officialProgramUrl: z.url().max(2_000).nullable().optional(),
  discoveryUrl: z.url().max(2_000).nullable().optional(),
  sourceKind: z.enum(SOURCE_KINDS).nullable().optional(),
  initialDiscoveryChannel: z.enum(DISCOVERY_CHANNELS).nullable().optional(),
  discoveryQuery: z.string().max(500).nullable().optional(),
  discoverySourceId: z.uuid().nullable().optional(),
  eligibilitySummary: z.string().max(2_000).nullable().optional(),
  educationLevels: shortStringArray,
  eligibleGraduationYears: yearArray,
  citizenshipRequirement: z.string().max(500).nullable().optional(),
  visaSponsorship: z.string().max(500).nullable().optional(),
  ageRequirement: z.string().max(500).nullable().optional(),
  careerStage: shortStringArray,
  disciplineTags: shortStringArray,
  sectorTags: shortStringArray,
  locationType: z.string().max(100).nullable().optional(),
  geographicRestrictions: shortStringArray,
  parsedDates: z.array(parsedOpportunityDateSchema).max(20).optional(),
  eligibilityResult: programEligibilityResultSchema.nullable().optional(),
  parserConfidence: z.number().min(0).max(1).nullable().optional(),
  scoreBreakdown: opportunityScoreBreakdownSchema.nullable().optional(),
  datePosted: optionalDate,
  sourceName: z.string().trim().min(1).max(200),
  sourceType: z.enum(SOURCE_TYPES),
  sourceUrl: z.url().max(2_000),
  applyUrl: z.url().max(2_000),
  canonicalUrl: z.url().max(2_000).optional(),
  paid: z.boolean().nullable().optional(),
});

export const opportunityCreateSchema = opportunityInputSchema.extend({
  applicationStatus: z.enum(APPLICATION_STATUSES).optional(),
  privateNotes: z.string().max(10_000).nullable().optional(),
});

export const opportunityPatchSchema = z
  .object({
    company: z.string().trim().min(1).max(200),
    position: z.string().trim().min(1).max(300),
    description: z.string().max(250_000),
    shortDescription: z.string().max(1_000).nullable(),
    location: z.string().max(300).nullable(),
    remoteStatus: z.enum(REMOTE_STATUSES),
    opportunityType: z.enum(OPPORTUNITY_TYPES),
    semester: z.string().max(100).nullable(),
    programYear: z.number().int().min(2020).max(2100).nullable(),
    requiredGraduationYear: z.string().max(100).nullable(),
    requiredMajor: z.string().max(500).nullable(),
    minimumGpa: z.number().min(0).max(4.5).nullable(),
    eligibility: z.string().max(2_000).nullable(),
    freshmanEligible: z.boolean(),
    sophomoreEligible: z.boolean(),
    deadline: optionalDate,
    datePosted: optionalDate,
    applyUrl: z.url().max(2_000),
    applicationStatus: z.enum(APPLICATION_STATUSES),
    privateNotes: z.string().max(10_000).nullable(),
    isActive: z.boolean(),
  })
  .partial()
  .strict();

export const sourceCreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  company: z.string().trim().min(1).max(200),
  sourceType: z.enum(SOURCE_TYPES),
  sourceKind: z.enum(SOURCE_KINDS).nullable().optional(),
  organization: z.string().trim().max(200).nullable().optional(),
  sourceUrl: z.url().max(2_000),
  boardToken: z.string().trim().max(500).nullable().optional(),
  enabled: z.boolean().default(true),
  priority: z.number().int().min(-100).max(100).default(0),
  parser: z.string().trim().max(100).nullable().optional(),
  categoryHints: shortStringArray,
  keywordHints: shortStringArray,
  allowedDomains: z.array(z.string().trim().min(1).max(253)).max(50).optional(),
  includePatterns: z.array(z.string().max(500)).max(50).optional(),
  excludePatterns: z.array(z.string().max(500)).max(50).optional(),
  crawlDepth: z.number().int().min(0).max(2).optional(),
  detailPageLimit: z.number().int().min(1).max(20).optional(),
  refreshIntervalHours: z.number().int().min(24).max(720).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const sourcePatchSchema = sourceCreateSchema.partial().strict();
export const discoveryQueryPatchSchema = z.object({
  enabled: z.boolean().optional(),
  refreshIntervalHours: z.number().int().min(24).max(720).optional(),
  priority: z.number().int().min(-100).max(100).optional(),
  allowedDomains: z.array(z.string().trim().min(1).max(253)).max(50).optional(),
}).strict();
export const discoveryReviewPatchSchema = z.object({
  status: z.enum(["pending", "approved", "dismissed", "resolved"]),
  resolutionNotes: z.string().trim().max(2_000).nullable().optional(),
}).strict();
export const missedOpportunityPatchSchema = z.object({
  resolved: z.boolean(),
  resolutionNotes: z.string().trim().max(2_000).nullable().optional(),
}).strict();
export const missedOpportunityReportSchema = z.object({
  url: z.url().max(2_000),
  discoveredVia: z.enum(["instagram", "newsletter", "social", "manual", "other"]),
  notes: z.string().trim().max(2_000).optional(),
}).strict();
export const keywordCreateSchema = z.object({
  value: z.string().trim().min(1).max(200),
  category: z.enum(KEYWORD_CATEGORIES),
  enabled: z.boolean().default(true),
  weight: z.number().int().min(-20).max(20).default(1),
});
export const keywordPatchSchema = keywordCreateSchema.partial().strict();
export const notificationSettingsSchema = z.object({
  emailEnabled: z.boolean(),
  discordEnabled: z.boolean(),
  highMatchThreshold: z.number().int().min(0).max(100),
  deadlineDays: z.number().int().min(1).max(90),
  sourceFailureThreshold: z.number().int().min(1).max(20),
});

export const opportunityQuerySchema = z.object({
  q: z.string().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  minScore: z.coerce.number().int().min(0).max(100).optional(),
  company: z.string().max(200).optional(),
  location: z.string().max(200).optional(),
  type: z.enum(OPPORTUNITY_TYPES).optional(),
  category: z.enum(OPPORTUNITY_CATEGORIES).optional(),
  subtype: z.enum(OPPORTUNITY_SUBTYPES).optional(),
  remote: z.enum(REMOTE_STATUSES).optional(),
  semester: z.string().max(100).optional(),
  programYear: z.coerce.number().int().min(2020).max(2100).optional(),
  major: z.string().max(200).optional(),
  maxGpa: z.coerce.number().min(0).max(4.5).optional(),
  deadlineBefore: z.coerce.date().optional(),
  deadlineAfter: z.coerce.date().optional(),
  discoveredAfter: z.coerce.date().optional(),
  freshmanEligible: z.enum(["true", "false"]).optional(),
  sophomoreEligible: z.enum(["true", "false"]).optional(),
  paid: z.enum(["true", "false", "unknown"]).optional(),
  classification: z.enum(["all", ...FINAL_CLASSIFICATIONS]).default("APPLY NOW"),
  eligibility: z.enum(["eligible-likely", "review", "all", ...ELIGIBILITY_STATUSES]).default("all"),
  classYear: z.enum(["all", ...CLASS_YEARS]).default("all"),
  gradYear: z.enum(["all", "2026", "2027", "2028", "2029", "2030", "2031", "2032", "2033", "2034", "2035"]).default("all"),
  deadline: z.enum(["all", "unknown", "rolling", "7", "30"]).default("all"),
  status: z.enum(APPLICATION_STATUSES).optional(),
  active: z.enum(["true", "false", "all"]).default("true"),
  sort: z.enum(["score", "newest", "posted", "deadline", "company", "status"]).default("score"),
});
