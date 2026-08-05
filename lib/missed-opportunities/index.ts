import type { MonitoredSource, OpportunityInput } from "@/lib/domain";
import { getDb } from "@/lib/db";
import { discoveryReviewItems, missedOpportunities, sources } from "@/lib/db/schema";
import { createDrizzleOpportunityPersistenceStore, persistOpportunityDraft } from "@/lib/refresh/persist-opportunity";
import { getSearchProfile } from "@/lib/search-profile";
import { fetchWithPolicy } from "@/lib/sources/fetch";
import { parseProgramPageWithFallback } from "@/lib/sources/program-page";

export type MissedOpportunityInput = {
  url: string;
  discoveredVia: "instagram" | "newsletter" | "social" | "manual" | "other";
  notes?: string;
};

type PersistenceResult = { opportunityId: string; changeType: "new" | "unchanged" | "updated" | "reopened" | "closed" };

export interface MissedOpportunityDependencies {
  findSource(url: string): Promise<MonitoredSource | null>;
  loadOpportunity(url: string, source: MonitoredSource): Promise<OpportunityInput>;
  persist(input: OpportunityInput, source: MonitoredSource, sourceRecordId: string | null): Promise<PersistenceResult>;
  recordMissed(input: {
    opportunityId: string;
    submittedUrl: string;
    discoveredVia: MissedOpportunityInput["discoveredVia"];
    notes: string | null;
    alreadyKnown: boolean;
    reasonMissed: string;
    sourceGap: string;
    suggestedFix: string;
  }): Promise<string>;
  createReview(input: {
    opportunityId: string;
    sourceId: string | null;
    missedOpportunityId: string;
    sourceGap: string;
    submittedUrl: string;
  }): Promise<string>;
}

function manualSource(url: string): MonitoredSource {
  const parsed = new URL(url);
  const now = new Date();
  return {
    id: "manual-report",
    name: "Manual official-page report",
    company: parsed.hostname.replace(/^www\./, ""),
    organization: parsed.hostname.replace(/^www\./, ""),
    sourceType: "custom-html",
    sourceKind: "program_page",
    sourceUrl: url,
    allowedDomains: [parsed.hostname],
    boardToken: null,
    enabled: true,
    priority: 100,
    lastCheckedAt: null,
    lastSuccessfulAt: null,
    failureCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export async function reportMissedOpportunity(input: MissedOpportunityInput, dependencies: MissedOpportunityDependencies) {
  const source = await dependencies.findSource(input.url);
  const effectiveSource = source ?? manualSource(input.url);
  const opportunity = await dependencies.loadOpportunity(input.url, effectiveSource);
  const persisted = await dependencies.persist(opportunity, effectiveSource, source?.id ?? null);
  const alreadyKnown = persisted.changeType !== "new";
  const sourceGap = !source ? "official_domain_not_monitored" : !source.enabled ? "source_disabled" : "candidate_not_discovered";
  const reasonMissed = !source
    ? "No monitored official source covered this domain."
    : !source.enabled
      ? "The matching official source was disabled."
      : "The configured source did not discover this page.";
  const suggestedFix = !source
    ? "Add a bounded official program or listing source for this domain."
    : !source.enabled
      ? "Review source health and enable it when safe."
      : "Adjust include patterns, candidate detection, or the approved discovery query.";
  const missedId = await dependencies.recordMissed({
    opportunityId: persisted.opportunityId,
    submittedUrl: input.url,
    discoveredVia: input.discoveredVia,
    notes: input.notes?.trim() || null,
    alreadyKnown,
    reasonMissed,
    sourceGap,
    suggestedFix,
  });
  const reviewItemId = await dependencies.createReview({
    opportunityId: persisted.opportunityId,
    sourceId: source?.id ?? null,
    missedOpportunityId: missedId,
    sourceGap,
    submittedUrl: input.url,
  });
  return { opportunityId: persisted.opportunityId, missedId, alreadyKnown, reviewItemId, sourceGap };
}

export function createMissedOpportunityDependencies(database = getDb()): MissedOpportunityDependencies {
  return {
    async findSource(value) {
      const target = new URL(value);
      const rows = await database.select().from(sources);
      return rows.find((source) => {
        const allowed = source.allowedDomains?.length ? source.allowedDomains : [new URL(source.sourceUrl).hostname];
        return allowed.some((domain) => target.hostname === domain || target.hostname.endsWith(`.${domain}`));
      }) ?? null;
    },
    async loadOpportunity(url, source) {
      const response = await fetchWithPolicy(url, { headers: { Accept: "text/html" } });
      const result = await parseProgramPageWithFallback(await response.text(), url, source);
      if (result.detection.decision === "reject") throw new Error(`The submitted page is not an active opportunity: ${result.detection.reasons.join(" ")}`);
      return {
        ...result.input,
        discoverySourceId: source.id === "manual-report" ? null : source.id,
        initialDiscoveryChannel: "manual_user_submission",
        discoveryUrl: url,
      };
    },
    async persist(input, source, sourceRecordId) {
      const registeredSources = await database.select().from(sources);
      const result = await persistOpportunityDraft(createDrizzleOpportunityPersistenceStore(database), {
        ...input,
        discoverySourceId: sourceRecordId,
      }, {
        source,
        sourceRecordId,
        profile: await getSearchProfile(),
        now: new Date(),
        isOfficial: true,
        sourcePriority: (name) => registeredSources.find((candidate) => candidate.name === name)?.priority ?? 0,
        isOfficialSource: (name) => registeredSources.some((candidate) => candidate.name === name),
      });
      return { opportunityId: result.opportunity.id, changeType: result.changeType };
    },
    async recordMissed(input) {
      const [created] = await database.insert(missedOpportunities).values(input).returning({ id: missedOpportunities.id });
      return created.id;
    },
    async createReview(input) {
      const [created] = await database.insert(discoveryReviewItems).values({
        opportunityId: input.opportunityId,
        sourceId: input.sourceId,
        missedOpportunityId: input.missedOpportunityId,
        reviewType: "missed_source_gap",
        title: "Review a reported missed opportunity",
        details: { sourceGap: input.sourceGap, submittedUrl: input.submittedUrl },
      }).returning({ id: discoveryReviewItems.id });
      return created.id;
    },
  };
}
