import { requireApiAdmin, internalError } from "@/lib/api";
import { getOpportunities } from "@/lib/data/queries";
import { formatClassYears } from "@/lib/eligibility";

function csvCell(value: unknown) {
  const text = value instanceof Date ? value.toISOString() : String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET() {
  const auth = await requireApiAdmin(); if ("error" in auth) return auth.error;
  try {
    const items = await getOpportunities({ includePrivate: true, includeInactive: true });
    const headers = [
      "Company or Organization", "Opportunity Title", "Application Link", "Location", "Remote Hybrid or On-site", "Employment or Program Type",
      "Posting Status", "Application Deadline", "Expected Start Date", "Expected End Date", "Expected Application-opening Date", "Internship Term",
      "Program Duration", "Hours per Week", "On-site Days per Week", "Compensation", "Housing or Relocation Support", "Required Degree",
      "Required Academic Year", "Required Graduation Year", "Accepted Graduation Years", "Required Major", "Minimum GPA", "Work-authorization Requirements",
      "Security-clearance Requirements", "Technical Eligibility", "Graduation-year Eligibility", "Student Feasibility", "Can Remain Enrolled Full-time",
      "Missing Information", "Eligibility Status", "Eligibility Confidence", "Eligibility Reasons", "Eligible Class Years", "Verification Status",
      "Verification Confidence", "Final Classification", "Recommendation Score", "Concise Reason", "Recommended Next Action", "Source",
      "Source URL", "Date Posting Verified", "Date Posted", "Date Discovered", "Date Warnings", "Duplicate Application Check", "Application Tracking Status", "Private Notes",
    ];
    const rows = items.map((item) => [
      item.company, item.position, item.applyUrl, item.location, item.remoteStatus, item.employmentType ?? item.opportunityType,
      item.verificationStatus, item.deadline, item.expectedStartDate, item.expectedEndDate, item.expectedApplicationOpenDate, item.semester,
      item.programDuration, item.hoursPerWeek, item.onSiteDaysPerWeek, item.compensation ?? (item.paid === true ? "Paid; amount not listed" : item.paid === false ? "Unpaid" : ""),
      item.housingOrRelocationSupport, item.requiredDegree, item.requiredAcademicYear, item.requiredGraduationYear, item.acceptedGraduationYears.join(", "),
      item.requiredMajor, item.minimumGpa, item.workAuthorizationRequirements, item.securityClearanceRequirements, item.technicalEligibility,
      item.graduationYearEligibility, item.studentFeasibility, item.canRemainEnrolledFullTime, listCell(item.missingInformation), item.eligibilityStatus,
      item.eligibilityConfidence, listCell(item.eligibilityReasons), item.eligibleClassYears.length ? formatClassYears(item.eligibleClassYears) : "",
      item.verificationStatus, item.verificationConfidence, item.finalClassification, item.matchScore, item.conciseReason, item.recommendedNextAction,
      item.sourceName, item.sourceUrl, item.lastVerified, item.datePosted, item.dateDiscovered, listCell(item.dateWarnings), item.duplicateApplicationStatus,
      item.applicationStatus, item.privateNotes,
    ]);
    const csv = `\uFEFF${[headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="opportunities-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "private, no-store" } });
  } catch (error) { return internalError(error); }
}

function listCell(values: string[]) {
  return values.join("; ");
}
