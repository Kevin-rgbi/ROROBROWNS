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
  semester?: string | null;
  programYear?: number | null;
  requiredGraduationYear?: string | null;
  requiredMajor?: string | null;
  minimumGpa?: number | null;
  eligibility?: string | null;
  freshmanEligible?: boolean;
  sophomoreEligible?: boolean;
  deadline?: Date | null;
  datePosted?: Date | null;
  sourceName: string;
  sourceType: SourceType;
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
  sourceUrl: string;
  boardToken: string | null;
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
