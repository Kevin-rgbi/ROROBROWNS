export const APPLICATION_STATUSES = [
  "Not Reviewed",
  "Interested",
  "Applying",
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
  "Archived",
] as const;

export const REMOTE_STATUSES = ["On-site", "Hybrid", "Remote", "Unspecified"] as const;
export const CLASS_YEARS = ["Freshman", "Sophomore", "Junior", "Senior", "Graduate", "Recent graduate"] as const;
export const ELIGIBILITY_STATUSES = ["Eligible", "Likely eligible", "Eligibility unclear", "Not eligible"] as const;
export const ELIGIBILITY_CONFIDENCES = ["High", "Medium", "Low"] as const;
export const FINAL_CLASSIFICATIONS = [
  "APPLY NOW",
  "APPLY SOON",
  "FUTURE WATCHLIST",
  "NEEDS VERIFICATION",
  "HIGH-VALUE BUT INELIGIBLE",
  "STUDENT-INCOMPATIBLE",
  "REJECT",
] as const;
export const REQUIREMENT_STATUSES = ["Eligible", "Ineligible", "Needs verification"] as const;
export const STUDENT_FEASIBILITY_STATUSES = ["Compatible", "Incompatible", "Needs verification"] as const;
export const DUPLICATE_APPLICATION_STATUSES = ["NOT APPLIED", "POSSIBLY APPLIED", "APPLIED", "APPLICATION CONFIRMED"] as const;

export const OPPORTUNITY_TYPES = [
  "Internship",
  "Externship",
  "Fellowship",
  "Research",
  "Scholarship",
  "Competition",
  "Conference",
  "Accelerator",
  "Hackathon",
  "Apprenticeship",
  "Co-op",
  "Early Career",
  "University Program",
  "Other",
] as const;

export const SOURCE_TYPES = ["greenhouse", "lever", "ashby", "custom-json", "custom-html"] as const;
export const KEYWORD_CATEGORIES = ["opportunity", "subject", "exclude"] as const;

export const OPPORTUNITY_CATEGORIES = [
  "employment",
  "research",
  "entrepreneurship",
  "education",
  "funding",
  "competition",
  "conference",
  "leadership",
  "government",
  "other",
] as const;

export const OPPORTUNITY_SUBTYPES = [
  "internship",
  "job",
  "fellowship",
  "reu",
  "research_program",
  "accelerator",
  "incubator",
  "venture_studio",
  "founder_program",
  "scholarship",
  "grant",
  "hackathon",
  "pitch_competition",
  "conference",
  "event",
  "leadership_program",
  "student_ambassador",
  "innovation_program",
  "educational_program",
  "showcase",
  "government_program",
  "other",
] as const;

export const SOURCE_KINDS = [
  "greenhouse",
  "lever",
  "ashby",
  "custom_json",
  "custom_html",
  "program_page",
  "listing_page",
  "rss",
  "sitemap",
  "calendar",
  "newsroom",
  "search_query",
] as const;

export const DISCOVERY_CHANNELS = [
  "ats",
  "official_program_page",
  "official_listing",
  "rss",
  "sitemap",
  "search_engine",
  "newsletter",
  "social_signal",
  "manual_user_submission",
] as const;

export const PROGRAM_APPLICATION_STATES = [
  "open",
  "opening_soon",
  "expression_of_interest",
  "rolling",
  "closed",
  "uncertain",
] as const;

export const PROGRAM_ELIGIBILITY_STATUSES = [
  "eligible",
  "likely_eligible",
  "uncertain",
  "likely_ineligible",
  "ineligible",
] as const;

export const PARSED_DATE_TYPES = [
  "application_open",
  "application_deadline",
  "priority_deadline",
  "interview",
  "info_session",
  "program_start",
  "program_end",
] as const;

export const OPPORTUNITY_URL_ROLES = [
  "overview",
  "application",
  "expression_of_interest",
  "registration",
  "cohort",
  "announcement",
  "other",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type RemoteStatus = (typeof REMOTE_STATUSES)[number];
export type ClassYear = (typeof CLASS_YEARS)[number];
export type EligibilityStatus = (typeof ELIGIBILITY_STATUSES)[number];
export type EligibilityConfidence = (typeof ELIGIBILITY_CONFIDENCES)[number];
export type FinalClassification = (typeof FINAL_CLASSIFICATIONS)[number];
export type RequirementStatus = (typeof REQUIREMENT_STATUSES)[number];
export type StudentFeasibilityStatus = (typeof STUDENT_FEASIBILITY_STATUSES)[number];
export type DuplicateApplicationStatus = (typeof DUPLICATE_APPLICATION_STATUSES)[number];
export type OpportunityType = (typeof OPPORTUNITY_TYPES)[number];
export type SourceType = (typeof SOURCE_TYPES)[number];
export type OpportunityCategory = (typeof OPPORTUNITY_CATEGORIES)[number];
export type OpportunitySubtype = (typeof OPPORTUNITY_SUBTYPES)[number];
export type SourceKind = (typeof SOURCE_KINDS)[number];
export type DiscoveryChannel = (typeof DISCOVERY_CHANNELS)[number];
export type ProgramApplicationState = (typeof PROGRAM_APPLICATION_STATES)[number];
export type ProgramEligibilityStatus = (typeof PROGRAM_ELIGIBILITY_STATUSES)[number];
export type ParsedDateType = (typeof PARSED_DATE_TYPES)[number];
export type OpportunityUrlRole = (typeof OPPORTUNITY_URL_ROLES)[number];

export type ParsedOpportunityDate = {
  value: string | null;
  type: ParsedDateType;
  confidence: number;
  sourceText: string;
};

export type ProgramEligibilityResult = {
  status: ProgramEligibilityStatus;
  reasons: string[];
  missingInformation: string[];
  confidence: number;
};

export type OpportunityScoreBreakdown = {
  total: number;
  fitScore: number;
  eligibilityScore: number;
  urgencyScore: number;
  strategicValueScore: number;
  fundingValueScore: number;
  logisticsScore: number;
  applicationEffortScore: number;
  reasons: string[];
  concerns: string[];
};

export type ScoreReason = {
  code: string;
  label: string;
  points: number;
};

export type OpportunityInput = {
  externalId?: string | null;
  company: string;
  position: string;
  description: string;
  shortDescription?: string | null;
  location?: string | null;
  remoteStatus?: RemoteStatus;
  employmentType?: string | null;
  opportunityType?: OpportunityType;
  category?: OpportunityCategory | null;
  subtype?: OpportunitySubtype | null;
  semester?: string | null;
  programYear?: number | null;
  requiredGraduationYear?: string | null;
  requiredMajor?: string | null;
  minimumGpa?: number | null;
  eligibility?: string | null;
  freshmanEligible?: boolean;
  sophomoreEligible?: boolean;
  deadline?: Date | null;
  applicationOpenDate?: Date | null;
  applicationDeadline?: Date | null;
  priorityDeadline?: Date | null;
  rollingAdmissions?: boolean | null;
  programStartDate?: Date | null;
  programEndDate?: Date | null;
  interviewDate?: Date | null;
  infoSessionDate?: Date | null;
  commitmentHoursPerWeek?: number | null;
  programDurationText?: string | null;
  compensationType?: string | null;
  stipendAmount?: string | null;
  prizeAmount?: string | null;
  fundingAmount?: string | null;
  applicationFee?: string | null;
  contactInformation?: string | null;
  requiresResume?: boolean | null;
  requiresCv?: boolean | null;
  requiresEssay?: boolean | null;
  requiresRecommendation?: boolean | null;
  requiresPortfolio?: boolean | null;
  requiresVideo?: boolean | null;
  requiresTranscript?: boolean | null;
  cohortName?: string | null;
  cohortYear?: number | null;
  programApplicationState?: ProgramApplicationState | null;
  officialApplicationUrl?: string | null;
  officialProgramUrl?: string | null;
  discoveryUrl?: string | null;
  initialDiscoveryChannel?: DiscoveryChannel | null;
  discoveryQuery?: string | null;
  discoverySourceId?: string | null;
  eligibilitySummary?: string | null;
  educationLevels?: string[] | null;
  eligibleGraduationYears?: number[] | null;
  citizenshipRequirement?: string | null;
  visaSponsorship?: string | null;
  ageRequirement?: string | null;
  careerStage?: string[] | null;
  disciplineTags?: string[] | null;
  sectorTags?: string[] | null;
  locationType?: string | null;
  geographicRestrictions?: string[] | null;
  parsedDates?: ParsedOpportunityDate[] | null;
  eligibilityResult?: ProgramEligibilityResult | null;
  parserConfidence?: number | null;
  scoreBreakdown?: OpportunityScoreBreakdown | null;
  datePosted?: Date | null;
  sourceName: string;
  sourceType: SourceType;
  sourceKind?: SourceKind | null;
  sourceUrl: string;
  applyUrl: string;
  canonicalUrl?: string;
  paid?: boolean | null;
};

export type OpportunityView = OpportunityInput & {
  id: string;
  matchScore: number;
  scoreReasons: ScoreReason[];
  eligibilityStatus: EligibilityStatus;
  eligibilityReasons: string[];
  eligibleClassYears: ClassYear[];
  eligibilityConfidence: EligibilityConfidence;
  dateWarnings: string[];
  verificationStatus: string;
  verificationConfidence: EligibilityConfidence;
  acceptedGraduationYears: number[];
  technicalEligibility: RequirementStatus;
  graduationYearEligibility: RequirementStatus;
  studentFeasibility: StudentFeasibilityStatus;
  canRemainEnrolledFullTime: boolean | null;
  missingInformation: string[];
  finalClassification: FinalClassification;
  conciseReason: string;
  recommendedNextAction: string;
  expectedStartDate: Date | null;
  expectedEndDate: Date | null;
  expectedApplicationOpenDate: Date | null;
  programDuration: string | null;
  hoursPerWeek: number | null;
  onSiteDaysPerWeek: number | null;
  compensation: string | null;
  housingOrRelocationSupport: string | null;
  requiredDegree: string | null;
  requiredAcademicYear: string | null;
  workAuthorizationRequirements: string | null;
  securityClearanceRequirements: string | null;
  duplicateApplicationStatus: DuplicateApplicationStatus;
  manualReviewNeeded: boolean;
  manualReviewReason: string | null;
  applicationStatus: ApplicationStatus;
  privateNotes?: string | null;
  isActive: boolean;
  dateDiscovered: Date;
  lastVerified: Date;
  missingCheckCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type MonitoredSource = {
  id: string;
  name: string;
  company: string;
  sourceType: SourceType;
  sourceKind?: SourceKind | null;
  organization?: string | null;
  sourceUrl: string;
  boardToken: string | null;
  parser?: string | null;
  categoryHints?: string[];
  keywordHints?: string[];
  allowedDomains?: string[];
  includePatterns?: string[];
  excludePatterns?: string[];
  crawlDepth?: number;
  detailPageLimit?: number;
  refreshIntervalHours?: number;
  metadata?: Record<string, unknown>;
  enabled: boolean;
  priority: number;
  lastCheckedAt: Date | null;
  lastSuccessfulAt: Date | null;
  failureCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type SearchProfileValues = {
  name: string;
  profileSummary: string;
  currentUndergraduate: boolean;
  currentClassYear: ClassYear;
  expectedGraduationYear: number;
  gpa: number | null;
  usWorkAuthorized: boolean;
  usCitizen: boolean;
  veteran: boolean;
  securityClearance: boolean;
  homeLocation: string;
  locationPreferences: string[];
  targetTerms: string[];
  targetRoles: string[];
  interests: string[];
  skills: string[];
  experienceHighlights: string[];
  opportunityTypes: string[];
};
