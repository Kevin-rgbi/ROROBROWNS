import { desc, eq } from "drizzle-orm";
import { getDb, hasDatabase } from "@/lib/db";
import { opportunities, refreshErrors, refreshRuns, sources } from "@/lib/db/schema";
import type { ApplicationStatus, OpportunityInput, OpportunityView, ScoreReason, SearchProfileValues } from "@/lib/domain";
import { demoOpportunities } from "@/lib/data/demo";
import { analyzeOpportunity } from "@/lib/classification";
import { evaluateEligibility } from "@/lib/eligibility";
import { scoreOpportunity } from "@/lib/scoring";
import { getSearchProfile } from "@/lib/search-profile";
import { DEFAULT_SEARCH_PROFILE } from "@/lib/search-profile/defaults";

export async function getOpportunities(options: { includePrivate?: boolean; includeInactive?: boolean } = {}) {
  const profile = await getSearchProfile();
  if (!hasDatabase()) return process.env.NODE_ENV === "development" ? rankOpportunities(demoOpportunities.map((item) => enrichOpportunity(item, profile, options.includePrivate))) : [];
  const rows = await getDb().select().from(opportunities).orderBy(desc(opportunities.matchScore), desc(opportunities.dateDiscovered)).limit(1_000);
  return rankOpportunities(rows.filter((row) => options.includeInactive || row.isActive).map((row) => enrichOpportunity(row, profile, options.includePrivate)));
}

export async function getOpportunity(id: string, includePrivate = false) {
  const profile = await getSearchProfile();
  if (!hasDatabase()) {
    const item = demoOpportunities.find((opportunity) => opportunity.id === id);
    return item ? enrichOpportunity(item, profile, includePrivate) : null;
  }
  const [row] = await getDb().select().from(opportunities).where(eq(opportunities.id, id)).limit(1);
  if (!row) return null;
  return enrichOpportunity(row, profile, includePrivate);
}

export async function getDashboardData(includePrivate = false) {
  const items = await getOpportunities({ includePrivate, includeInactive: includePrivate });
  const now = new Date();
  const week = new Date(now.getTime() + 7 * 86_400_000);
  let sourceRows: Array<typeof sources.$inferSelect> = [];
  let runRows: Array<typeof refreshRuns.$inferSelect> = [];
  let errorRows: Array<typeof refreshErrors.$inferSelect> = [];
  if (hasDatabase()) {
    [sourceRows, runRows, errorRows] = await Promise.all([
      getDb().select().from(sources).orderBy(desc(sources.priority)),
      getDb().select().from(refreshRuns).orderBy(desc(refreshRuns.startedAt)).limit(8),
      getDb().select().from(refreshErrors).orderBy(desc(refreshErrors.createdAt)).limit(8),
    ]);
  }
  const active = items.filter((item) => item.isActive);
  const knownDeadlines = active.filter((item) => item.deadline).length;
  const unknownDeadlines = active.length - knownDeadlines;
  const spaceScholarshipSignal = /\b(l['’]?space|nasa|space|aerospace|aeronautics|astronautics|spacecraft|satellite|planetary|rocket|scholarship|grant|competition|hackathon|conference|accelerator)\b/i;
  const spaceScholarshipTypes = new Set(["Scholarship", "Competition", "Conference", "Accelerator", "Hackathon", "University Program"]);
  return {
    opportunities: active,
    topOpportunities: diversifyTopOpportunities(active),
    summer2027Priority: diversifyTopOpportunities(active.filter((item) => item.semester === "Summer 2027"), 6, ["APPLY NOW", "APPLY SOON", "FUTURE WATCHLIST"]),
    spaceScholarshipOpportunities: diversifyTopOpportunities(
      active.filter((item) => spaceScholarshipTypes.has(item.opportunityType ?? "") || spaceScholarshipSignal.test(`${item.company} ${item.position} ${item.sourceName}`)),
      8,
      ["APPLY NOW", "APPLY SOON", "FUTURE WATCHLIST", "NEEDS VERIFICATION", "HIGH-VALUE BUT INELIGIBLE"],
    ),
    sources: sourceRows,
    runs: runRows,
    errors: errorRows,
    stats: {
      discoveredToday: active.filter((item) => item.dateDiscovered.toDateString() === now.toDateString()).length,
      active: active.length,
      deadlinesSoon: active.filter((item) => item.deadline && item.deadline >= now && item.deadline <= week).length,
      unknownDeadlines,
      deadlineCoverage: active.length ? Math.round((knownDeadlines / active.length) * 100) : 0,
      inProgress: items.filter((item) => ["Interested", "Applying", "Assessment", "Interview"].includes(item.applicationStatus)).length,
      submitted: items.filter((item) => ["Applied", "Assessment", "Interview", "Offer"].includes(item.applicationStatus)).length,
      sources: sourceRows.filter((source) => source.enabled).length,
      classifications: Object.fromEntries(["APPLY NOW", "APPLY SOON", "FUTURE WATCHLIST", "NEEDS VERIFICATION", "HIGH-VALUE BUT INELIGIBLE", "STUDENT-INCOMPATIBLE", "REJECT"].map((classification) => [classification, active.filter((item) => item.finalClassification === classification).length])),
    },
  };
}

type EnrichableOpportunity = OpportunityInput & {
  id: string;
  matchScore: number;
  scoreReasons: ScoreReason[];
  applicationStatus: ApplicationStatus;
  privateNotes?: string | null;
  isActive: boolean;
  dateDiscovered: Date;
  lastVerified: Date;
  missingCheckCount: number;
  createdAt: Date;
  updatedAt: Date;
};

function enrichOpportunity(item: EnrichableOpportunity, profile: SearchProfileValues = DEFAULT_SEARCH_PROFILE, includePrivate = false): OpportunityView {
  const now = new Date();
  const evaluation = evaluateEligibility(item, now, profile);
  const scoring = scoreOpportunity(item, now, profile);
  const applicationStatus = includePrivate ? item.applicationStatus : "Not Reviewed";
  const decision = analyzeOpportunity({ ...item, applicationStatus }, now, profile);
  return {
    ...item,
    matchScore: scoring.score,
    scoreReasons: scoring.reasons,
    eligibilityStatus: evaluation.status,
    eligibilityReasons: evaluation.reasons,
    eligibleClassYears: evaluation.eligibleClassYears,
    eligibilityConfidence: evaluation.confidence,
    dateWarnings: evaluation.dateWarnings,
    verificationStatus: evaluation.verificationStatus,
    verificationConfidence: evaluation.verificationConfidence,
    ...decision,
    privateNotes: includePrivate ? item.privateNotes : undefined,
    applicationStatus,
  };
}

function rankOpportunities(items: OpportunityView[]) {
  const classificationRank = { "APPLY NOW": 0, "APPLY SOON": 1, "FUTURE WATCHLIST": 2, "NEEDS VERIFICATION": 3, "HIGH-VALUE BUT INELIGIBLE": 4, "STUDENT-INCOMPATIBLE": 5, "REJECT": 6 };
  return [...items].sort((a, b) => classificationRank[a.finalClassification] - classificationRank[b.finalClassification] || b.matchScore - a.matchScore || b.dateDiscovered.getTime() - a.dateDiscovered.getTime());
}

function diversifyTopOpportunities(items: OpportunityView[], limit = 10, allowedClassifications: OpportunityView["finalClassification"][] = ["APPLY NOW"]) {
  const ranked = rankOpportunities(items).filter((item) => allowedClassifications.includes(item.finalClassification));
  const counts = new Map<string, number>();
  const selected: OpportunityView[] = [];
  for (const item of ranked) {
    const count = counts.get(item.company) ?? 0;
    if (count >= 2) continue;
    selected.push(item);
    counts.set(item.company, count + 1);
    if (selected.length >= limit) return selected;
  }
  for (const item of ranked) {
    if (selected.some((selectedItem) => selectedItem.id === item.id)) continue;
    selected.push(item);
    if (selected.length >= limit) break;
  }
  return selected;
}
