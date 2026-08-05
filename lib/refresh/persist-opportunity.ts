import { and, eq, inArray, or } from "drizzle-orm";
import type { MonitoredSource, OpportunityInput, SearchProfileValues } from "@/lib/domain";
import { analyzeOpportunity } from "@/lib/classification";
import { createContentHash, createOpportunityIdentityKeys, choosePreferredSource, preferredSourceFields } from "@/lib/deduplication";
import { upsertOpportunitySource } from "@/lib/deduplication/provenance";
import { getDb } from "@/lib/db";
import { discoveryReviewItems, opportunities, opportunityScoreEvents } from "@/lib/db/schema";
import { isOpportunityCurrentlyActive } from "@/lib/opportunity-activity";
import { classifyOpportunityChange, type OpportunityChangeType } from "@/lib/refresh/change-detection";
import { sanitizeDatePosted } from "@/lib/refresh/date-hygiene";
import { scoreOpportunity } from "@/lib/scoring";
import type { NotificationOpportunityCandidate } from "@/lib/notifications/selection";

type OpportunityRecord = typeof opportunities.$inferSelect;
type OpportunityInsert = typeof opportunities.$inferInsert;

export type PersistenceReviewItem = {
  reviewType: string;
  title: string;
  details: Record<string, unknown>;
  confidence: number | null;
  id?: string;
};

export interface OpportunityPersistenceStore {
  findCandidates(identity: ReturnType<typeof createOpportunityIdentityKeys>, input: OpportunityInput): Promise<OpportunityRecord[]>;
  insert(values: OpportunityInsert): Promise<OpportunityRecord | null>;
  update(id: string, values: Partial<OpportunityInsert>): Promise<OpportunityRecord>;
  observe(input: Parameters<typeof upsertOpportunitySource>[1], observedAt: Date): Promise<void>;
  recordScore(input: { opportunityId: string; score: number; breakdown: OpportunityInput["scoreBreakdown"]; reasons: OpportunityRecord["scoreReasons"] }): Promise<void>;
  createReview(input: PersistenceReviewItem & { opportunityId: string; sourceId: string | null }): Promise<string>;
}

type Database = ReturnType<typeof getDb>;

export function createDrizzleOpportunityPersistenceStore(database: Database): OpportunityPersistenceStore {
  return {
    async findCandidates(identity, input) {
      const urlRows = await database.select().from(opportunities).where(or(
        eq(opportunities.canonicalUrl, identity.canonicalUrl),
        and(eq(opportunities.applyUrl, identity.applicationUrl), eq(opportunities.company, input.company), eq(opportunities.position, input.position)),
      ));
      const keys = [identity.programIdentityKey, identity.versionedDedupeKey, identity.legacyDedupeKey].filter((value): value is string => Boolean(value));
      const keyedRows = keys.length ? await database.select().from(opportunities).where(inArray(opportunities.dedupeKey, keys)) : [];
      return [...new Map([...urlRows, ...keyedRows].map((row) => [row.id, row])).values()];
    },
    async insert(values) {
      const [inserted] = await database.insert(opportunities).values(values).onConflictDoNothing({ target: opportunities.canonicalUrl }).returning();
      return inserted ?? null;
    },
    async update(id, values) {
      const [updated] = await database.update(opportunities).set(values).where(eq(opportunities.id, id)).returning();
      if (!updated) throw new Error(`Opportunity ${id} was not found during persistence.`);
      return updated;
    },
    async observe(input, observedAt) {
      await upsertOpportunitySource(database, input, observedAt);
    },
    async recordScore(input) {
      await database.insert(opportunityScoreEvents).values(input);
    },
    async createReview(input) {
      const [created] = await database.insert(discoveryReviewItems).values(input).returning({ id: discoveryReviewItems.id });
      return created.id;
    },
  };
}

export type PersistenceContext = {
  source: MonitoredSource;
  profile: SearchProfileValues;
  now: Date;
  isOfficial: boolean;
  sourcePriority: (sourceName: string) => number;
  isOfficialSource: (sourceName: string) => boolean;
  sourceRecordId?: string | null;
};

function automatedValues(
  item: OpportunityInput,
  context: PersistenceContext,
  existing: OpportunityRecord | null,
  preferred: Pick<OpportunityInsert, "sourceName" | "sourceType" | "sourceUrl" | "applyUrl" | "canonicalUrl">,
) {
  const identity = createOpportunityIdentityKeys(item);
  const contentHash = createContentHash(item);
  const isActive = isOpportunityCurrentlyActive(item, context.now);
  const scoring = scoreOpportunity(item, context.now, context.profile);
  const decision = analyzeOpportunity({ ...item, isActive, lastVerified: context.now, missingCheckCount: 0 }, context.now, context.profile);
  const programEligibility = "eligibility" in scoring ? scoring.eligibility : item.eligibilityResult;
  const scoreBreakdown = "breakdown" in scoring ? scoring.breakdown : item.scoreBreakdown;
  const values: OpportunityInsert = {
    externalId: item.externalId ?? null,
    company: item.company,
    position: item.position,
    description: item.description,
    shortDescription: item.shortDescription ?? null,
    location: item.location ?? null,
    remoteStatus: item.remoteStatus,
    employmentType: item.employmentType ?? null,
    opportunityType: item.opportunityType,
    category: item.category ?? null,
    subtype: item.subtype ?? null,
    semester: item.semester ?? null,
    programYear: item.programYear ?? null,
    requiredGraduationYear: item.requiredGraduationYear ?? null,
    requiredMajor: item.requiredMajor ?? null,
    minimumGpa: item.minimumGpa ?? null,
    eligibility: item.eligibility ?? null,
    freshmanEligible: item.freshmanEligible,
    sophomoreEligible: item.sophomoreEligible,
    paid: item.paid ?? null,
    deadline: item.deadline ?? null,
    applicationOpenDate: item.applicationOpenDate ?? null,
    applicationDeadline: item.applicationDeadline ?? null,
    priorityDeadline: item.priorityDeadline ?? null,
    rollingAdmissions: item.rollingAdmissions ?? null,
    programStartDate: item.programStartDate ?? null,
    programEndDate: item.programEndDate ?? null,
    interviewDate: item.interviewDate ?? null,
    infoSessionDate: item.infoSessionDate ?? null,
    commitmentHoursPerWeek: item.commitmentHoursPerWeek ?? null,
    programDurationText: item.programDurationText ?? null,
    compensationType: item.compensationType ?? null,
    stipendAmount: item.stipendAmount ?? null,
    prizeAmount: item.prizeAmount ?? null,
    fundingAmount: item.fundingAmount ?? null,
    applicationFee: item.applicationFee ?? null,
    contactInformation: item.contactInformation ?? null,
    requiresResume: item.requiresResume ?? null,
    requiresCv: item.requiresCv ?? null,
    requiresEssay: item.requiresEssay ?? null,
    requiresRecommendation: item.requiresRecommendation ?? null,
    requiresPortfolio: item.requiresPortfolio ?? null,
    requiresVideo: item.requiresVideo ?? null,
    requiresTranscript: item.requiresTranscript ?? null,
    cohortName: item.cohortName ?? null,
    cohortYear: item.cohortYear ?? null,
    programApplicationState: item.programApplicationState ?? null,
    officialApplicationUrl: item.officialApplicationUrl ?? null,
    officialProgramUrl: item.officialProgramUrl ?? null,
    discoveryUrl: item.discoveryUrl ?? null,
    initialDiscoveryChannel: item.initialDiscoveryChannel ?? null,
    discoveryQuery: item.discoveryQuery ?? null,
    discoverySourceId: item.discoverySourceId ?? null,
    eligibilitySummary: item.eligibilitySummary ?? null,
    educationLevels: item.educationLevels ?? null,
    eligibleGraduationYears: item.eligibleGraduationYears ?? null,
    citizenshipRequirement: item.citizenshipRequirement ?? null,
    visaSponsorship: item.visaSponsorship ?? null,
    ageRequirement: item.ageRequirement ?? null,
    careerStage: item.careerStage ?? null,
    disciplineTags: item.disciplineTags ?? null,
    sectorTags: item.sectorTags ?? null,
    locationType: item.locationType ?? null,
    geographicRestrictions: item.geographicRestrictions ?? null,
    parsedDates: item.parsedDates ?? null,
    eligibilityResult: programEligibility ?? null,
    parserConfidence: item.parserConfidence ?? null,
    scoreBreakdown: scoreBreakdown ?? null,
    datePosted: sanitizeDatePosted(item.datePosted, existing?.dateDiscovered ?? context.now, context.now),
    dateDiscovered: existing?.dateDiscovered ?? context.now,
    lastVerified: context.now,
    ...preferred,
    dedupeKey: identity.programIdentityKey ?? identity.versionedDedupeKey,
    matchScore: scoring.score,
    scoreReasons: scoring.reasons,
    contentHash,
    missingCheckCount: 0,
    isActive,
    updatedAt: context.now,
  };
  return { values, identity, scoring, decision, isActive, contentHash };
}

function reviewCandidates(item: OpportunityInput): PersistenceReviewItem[] {
  const reviews: PersistenceReviewItem[] = [];
  if (item.parserConfidence !== null && item.parserConfidence !== undefined && item.parserConfidence < 0.7) {
    reviews.push({ reviewType: "low_parser_confidence", title: `Verify extraction: ${item.position}`, details: { parserConfidence: item.parserConfidence, officialProgramUrl: item.officialProgramUrl }, confidence: item.parserConfidence });
  }
  if (item.eligibleGraduationYears?.includes(2028) && !item.eligibleGraduationYears.includes(2029)) {
    reviews.push({ reviewType: "graduation_2028", title: `Review 2028 graduation requirement: ${item.position}`, details: { eligibleGraduationYears: item.eligibleGraduationYears }, confidence: item.parserConfidence ?? null });
  }
  if (item.eligibilityResult?.status === "uncertain") {
    reviews.push({ reviewType: "eligibility_uncertain", title: `Verify eligibility: ${item.position}`, details: { missingInformation: item.eligibilityResult.missingInformation }, confidence: item.eligibilityResult.confidence });
  }
  return reviews;
}

export async function persistOpportunityDraft(
  store: OpportunityPersistenceStore,
  item: OpportunityInput,
  context: PersistenceContext,
) {
  const identity = createOpportunityIdentityKeys(item);
  const candidates = await store.findCandidates(identity, item);
  const exactCanonical = candidates.find((candidate) => candidate.canonicalUrl === identity.canonicalUrl);
  const eligibleCandidates = exactCanonical ? [exactCanonical] : candidates;
  const existing = eligibleCandidates.reduce<OpportunityRecord | null>((selected, candidate) => {
    if (!selected) return candidate;
    const selectedOfficial = context.isOfficialSource(selected.sourceName);
    const candidateOfficial = context.isOfficialSource(candidate.sourceName);
    return choosePreferredSource(
      { ...selected, priority: context.sourcePriority(selected.sourceName), isOfficial: selectedOfficial },
      { ...candidate, priority: context.sourcePriority(candidate.sourceName), isOfficial: candidateOfficial },
    ) === candidate ? candidate : selected;
  }, null);
  const incoming = {
    sourceName: item.sourceName,
    sourceType: item.sourceType,
    sourceUrl: item.sourceUrl,
    applyUrl: identity.applicationUrl,
    canonicalUrl: identity.canonicalUrl,
    priority: context.source.priority,
    isOfficial: context.isOfficial,
  };
  const current = existing ? {
    sourceName: existing.sourceName,
    sourceType: existing.sourceType,
    sourceUrl: existing.sourceUrl,
    applyUrl: existing.applyUrl,
    canonicalUrl: existing.canonicalUrl,
    priority: context.sourcePriority(existing.sourceName),
    isOfficial: context.isOfficialSource(existing.sourceName),
  } : null;
  const incomingIsPreferred = !current || choosePreferredSource(current, incoming) === incoming;
  const preferred = current ? preferredSourceFields(current, incoming) : incoming;
  const built = automatedValues(item, context, existing, {
    sourceName: preferred.sourceName,
    sourceType: preferred.sourceType ?? item.sourceType,
    sourceUrl: preferred.sourceUrl,
    applyUrl: preferred.applyUrl,
    canonicalUrl: preferred.canonicalUrl,
  });
  const change = classifyOpportunityChange(existing, built.values as Parameters<typeof classifyOpportunityChange>[1]);
  let opportunity: OpportunityRecord;

  if (existing) {
    const update = !incomingIsPreferred ? {
      lastVerified: context.now,
      missingCheckCount: 0,
      updatedAt: context.now,
    } : change.type === "unchanged" ? {
      lastVerified: context.now,
      dedupeKey: built.values.dedupeKey,
      matchScore: built.values.matchScore,
      scoreReasons: built.values.scoreReasons,
      scoreBreakdown: built.values.scoreBreakdown,
      eligibilityResult: built.values.eligibilityResult,
      missingCheckCount: 0,
      updatedAt: context.now,
    } : built.values;
    opportunity = await store.update(existing.id, update);
  } else {
    opportunity = await store.insert(built.values) ?? (await store.findCandidates(identity, item))[0];
    if (!opportunity) throw new Error(`Concurrent opportunity insert was not found: ${identity.canonicalUrl}`);
  }

  const observations: Array<{ url: string; role: "overview" | "application" }> = [{ url: identity.canonicalUrl, role: "overview" }];
  if (identity.applicationUrl !== identity.canonicalUrl) observations.push({ url: identity.applicationUrl, role: "application" as const });
  for (const observation of observations) {
    await store.observe({
      opportunityId: opportunity.id,
      sourceId: context.sourceRecordId !== undefined ? context.sourceRecordId : context.source.id,
      sourceName: item.sourceName,
      sourceUrl: item.sourceUrl,
      discoveredUrl: observation.url,
      contentHash: built.contentHash,
      isOfficial: context.isOfficial,
      discoveryChannel: item.initialDiscoveryChannel ?? "official_listing",
      referringUrl: item.discoveryUrl ?? item.sourceUrl,
      discoveryQuery: item.discoveryQuery ?? null,
      urlRole: observation.role,
      parserConfidence: item.parserConfidence ?? null,
    }, context.now);
  }
  if (!existing || change.type !== "unchanged") {
    await store.recordScore({ opportunityId: opportunity.id, score: built.scoring.score, breakdown: built.values.scoreBreakdown ?? undefined, reasons: built.scoring.reasons });
  }

  const reviews = !existing || change.type !== "unchanged" ? reviewCandidates(item) : [];
  for (const review of reviews) review.id = await store.createReview({ ...review, opportunityId: opportunity.id, sourceId: context.sourceRecordId !== undefined ? context.sourceRecordId : context.source.id });
  const text = `${item.position} ${item.description}`.toLowerCase();
  const notificationCandidate: NotificationOpportunityCandidate | null = incomingIsPreferred && change.notificationEligible && built.isActive ? {
    opportunityId: opportunity.id,
    contentHash: built.contentHash,
    company: item.company,
    position: item.position,
    category: item.category,
    subtype: item.subtype,
    cohortYear: item.cohortYear,
    programApplicationState: item.programApplicationState,
    applyUrl: item.officialApplicationUrl ?? item.applyUrl,
    matchScore: built.scoring.score,
    scoreReasons: built.scoring.reasons,
    missingInformation: built.decision.missingInformation,
    deadline: item.applicationDeadline ?? item.deadline ?? null,
    priorityDeadline: item.priorityDeadline ?? null,
    changeType: change.type,
    rollingOrEarlyClose: Boolean(item.rollingAdmissions || /\b(rolling|applications? may close early|apply early|reviewed as received)\b/.test(text)),
    underclassProgram: Boolean(item.freshmanEligible || item.sophomoreEligible || item.educationLevels?.includes("undergraduate") || /\b(freshm[ae]n|sophomore|underclassm[ae]n|first[- ]years?)\b/.test(text)),
    exceptionalRelevant: built.scoring.reasons.some((entry) => ["computational-biomedical", "technical-alignment", "program-healthcare-fit", "program-research-fit", "program-entrepreneurship-fit"].includes(entry.code)),
    finalClassification: built.decision.finalClassification,
    dateDiscovered: opportunity.dateDiscovered,
  } : null;

  return {
    opportunity,
    changeType: (existing ? change.type : "new") as OpportunityChangeType,
    incomingIsPreferred,
    notificationCandidate,
    reviewItems: reviews,
    canonicalUrl: identity.canonicalUrl,
  };
}
