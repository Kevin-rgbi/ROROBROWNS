import type { OpportunityView } from "@/lib/domain";

const now = new Date();
export const demoOpportunities: OpportunityView[] = [
  {
    id: "demo-1", externalId: "demo-1", company: "Northstar Health", position: "Software Engineering Intern — AI Platform",
    description: "Build trustworthy AI-assisted workflows for clinical research teams. Open to all undergraduate class years.",
    shortDescription: "Build AI-assisted workflows for clinical research teams.", location: "New York, NY · Hybrid", remoteStatus: "Hybrid",
    employmentType: "Internship", opportunityType: "Internship", semester: "Summer 2027", programYear: 2027,
    requiredGraduationYear: "2027, 2028, 2029", requiredMajor: "Computer Science, Engineering, or related field", minimumGpa: null,
    eligibility: "All undergraduate class years", freshmanEligible: true, sophomoreEligible: true, paid: true,
    deadline: new Date("2027-01-30"), datePosted: new Date("2026-06-22"), sourceName: "Northstar Greenhouse", sourceType: "greenhouse",
    sourceUrl: "https://example.com/careers", applyUrl: "https://example.com/jobs/ai-intern", canonicalUrl: "https://example.com/jobs/ai-intern",
    matchScore: 15, scoreReasons: [{ code: "target-subject", label: "Strong target subject match", points: 3 }, { code: "underclass-eligible", label: "All undergraduates eligible", points: 3 }, { code: "location-fit", label: "NY metro or hybrid", points: 2 }],
    applicationStatus: "Interested", privateNotes: null, isActive: true, dateDiscovered: now, lastVerified: now, missingCheckCount: 0, createdAt: now, updatedAt: now,
  },
  {
    id: "demo-2", company: "Civic Systems Lab", position: "Undergraduate Research Fellow", description: "Public-interest technology research using machine learning and data science.",
    shortDescription: "Public-interest ML and data research.", location: "Remote, United States", remoteStatus: "Remote", opportunityType: "Fellowship",
    semester: "Fall 2026", programYear: 2026, minimumGpa: 3, eligibility: "Freshmen and sophomores welcome", freshmanEligible: true, sophomoreEligible: true,
    deadline: new Date("2026-08-15"), datePosted: new Date("2026-06-18"), sourceName: "Civic Lab Opportunities", sourceType: "custom-json", sourceUrl: "https://example.org/opportunities",
    applyUrl: "https://example.org/apply/research-fellow", canonicalUrl: "https://example.org/apply/research-fellow", matchScore: 14,
    scoreReasons: [{ code: "research-fit", label: "Targeted interdisciplinary research", points: 2 }], applicationStatus: "Applying", isActive: true,
    dateDiscovered: new Date("2026-06-25"), lastVerified: now, missingCheckCount: 0, createdAt: now, updatedAt: now,
  },
  {
    id: "demo-3", company: "Biome Works", position: "Biomedical Engineering Co-op", description: "Product development for next-generation diagnostics.", shortDescription: "Diagnostics product development co-op.",
    location: "Jersey City, NJ", remoteStatus: "On-site", opportunityType: "Co-op", semester: "Spring 2027", programYear: 2027,
    requiredMajor: "Biomedical or Mechanical Engineering", minimumGpa: 3, eligibility: "Undergraduates", freshmanEligible: false, sophomoreEligible: true,
    deadline: new Date("2026-10-01"), datePosted: new Date("2026-06-12"), sourceName: "Biome Ashby", sourceType: "ashby", sourceUrl: "https://example.net/careers",
    applyUrl: "https://example.net/jobs/biomed-coop", canonicalUrl: "https://example.net/jobs/biomed-coop", matchScore: 10,
    scoreReasons: [{ code: "mission-fit", label: "Healthcare or biotechnology", points: 2 }], applicationStatus: "Not Reviewed", isActive: true,
    dateDiscovered: new Date("2026-06-24"), lastVerified: now, missingCheckCount: 0, createdAt: now, updatedAt: now,
  },
].map((item) => ({
  externalId: null, employmentType: null, requiredGraduationYear: null, requiredMajor: null, paid: null,
  eligibilityStatus: "Likely eligible",
  eligibilityReasons: ["Demo data is re-evaluated against your saved profile at runtime."],
  eligibleClassYears: [],
  eligibilityConfidence: "Medium",
  dateWarnings: [],
  verificationStatus: "Appears open",
  verificationConfidence: "Medium",
  ...item,
} as unknown as OpportunityView));
