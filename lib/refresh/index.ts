import pLimit from "p-limit";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { discoveryQueries, keywords, opportunities, refreshErrors, refreshRuns, sources } from "@/lib/db/schema";
import { nextStaleState } from "@/lib/deduplication";
import { normalizeOpportunity, matchesKeywords, DEFAULT_OPPORTUNITY_KEYWORDS, DEFAULT_SUBJECT_KEYWORDS, keywordsForGroups } from "@/lib/normalization";
import { notifyHighMatch } from "@/lib/notifications";
import type { NotificationOpportunityCandidate } from "@/lib/notifications/selection";
import { createDrizzleOpportunityPersistenceStore, persistOpportunityDraft } from "@/lib/refresh/persist-opportunity";
import { recordRefreshSourceResult, resolvedSourceKind } from "@/lib/refresh/source-result";
import { getSearchProfile } from "@/lib/search-profile";
import { DEFAULT_DISCOVERY_QUERIES, discoveryQueryAsSource } from "@/lib/search/queries";
import { getSourceAdapter } from "@/lib/sources";
import { selectDueSources } from "@/lib/sources/cadence";
import { getCuratedSourceMetadata, syncCuratedSources } from "@/lib/sources/registry";
import { opportunityInputSchema } from "@/lib/validation/schemas";

export class RefreshInProgressError extends Error {
  constructor() { super("A refresh is already running"); }
}

type RefreshSummary = {
  runId: string;
  status: "completed" | "completed_with_errors";
  sourcesChecked: number;
  opportunitiesFound: number;
  insertedCount: number;
  updatedCount: number;
  reopenedCount: number;
  unchangedCount: number;
  notificationCandidateCount: number;
  inactiveCount: number;
  errorCount: number;
  durationMs: number;
};

export async function runRefresh(trigger: "cron" | "manual" = "cron"): Promise<RefreshSummary> {
  const db = getDb();
  const startedAt = new Date();
  let run: typeof refreshRuns.$inferSelect;
  try {
    [run] = await db.insert(refreshRuns).values({ trigger, lockKey: "global-refresh" }).returning();
  } catch (error) {
    if ((error as { code?: string }).code === "23505" || String(error).includes("refresh_runs_lock_key_unique")) throw new RefreshInProgressError();
    throw error;
  }

  const summary = {
    sourcesChecked: 0,
    opportunitiesFound: 0,
    insertedCount: 0,
    updatedCount: 0,
    reopenedCount: 0,
    unchangedCount: 0,
    notificationCandidateCount: 0,
    inactiveCount: 0,
    errorCount: 0,
  };
  const notificationCandidates: NotificationOpportunityCandidate[] = [];

  try {
    await Promise.all([
      syncCuratedSources(db, startedAt),
      db.insert(discoveryQueries).values(DEFAULT_DISCOVERY_QUERIES).onConflictDoNothing({ target: discoveryQueries.stableKey }),
    ]);
    const [enabledSources, enabledQueries, customKeywords, searchProfile] = await Promise.all([
      db.select().from(sources).where(eq(sources.enabled, true)).orderBy(desc(sources.priority)),
      db.select().from(discoveryQueries).where(eq(discoveryQueries.enabled, true)).orderBy(desc(discoveryQueries.priority)),
      db.select().from(keywords).where(eq(keywords.enabled, true)),
      getSearchProfile(),
    ]);
    const customOpportunityKeywords = customKeywords.filter((keyword) => keyword.category === "opportunity").map((keyword) => keyword.value);
    const profileSubjectKeywords = [
      ...searchProfile.targetRoles,
      ...searchProfile.interests,
      ...searchProfile.skills,
      ...customKeywords.filter((keyword) => keyword.category === "subject").map((keyword) => keyword.value),
    ];
    const excludeKeywords = customKeywords.filter((keyword) => keyword.category === "exclude").map((keyword) => keyword.value.toLowerCase());
    const querySources = enabledQueries.map(discoveryQueryAsSource);
    const dueSources = selectDueSources([...enabledSources, ...querySources], trigger, startedAt);
    const queryById = new Map(enabledQueries.map((query) => [query.id, query]));
    const allPriorities = [...enabledSources, ...querySources];
    const persistenceStore = createDrizzleOpportunityPersistenceStore(db);
    const limit = pLimit(4);

    await Promise.all(dueSources.map((source) => limit(async () => {
      const discoveryQueryRecord = source.sourceKind === "search_query" ? queryById.get(source.id) : undefined;
      const sourceRecordId = discoveryQueryRecord ? null : source.id;
      summary.sourcesChecked += 1;
      const sourceStartedAt = new Date();
      const seenCanonicalUrls = new Set<string>();
      const sourceCounts = { discovered: 0, inserted: 0, updated: 0, skipped: 0 };
      try {
        const curated = getCuratedSourceMetadata(source.name);
        const groupedKeywords = curated ? keywordsForGroups(curated.keywordGroups) : {
          opportunityKeywords: DEFAULT_OPPORTUNITY_KEYWORDS,
          subjectKeywords: DEFAULT_SUBJECT_KEYWORDS,
        };
        const opportunityKeywords = [...groupedKeywords.opportunityKeywords, ...customOpportunityKeywords];
        const subjectKeywords = [...groupedKeywords.subjectKeywords, ...profileSubjectKeywords];
        const rawItems = await getSourceAdapter(source).fetch(source);

        for (const raw of rawItems) {
          const parsed = opportunityInputSchema.safeParse(normalizeOpportunity(raw));
          if (!parsed.success || !matchesKeywords(parsed.data, opportunityKeywords, subjectKeywords)) {
            sourceCounts.skipped += 1;
            continue;
          }
          const item = parsed.data;
          if (excludeKeywords.some((keyword) => `${item.position} ${item.description}`.toLowerCase().includes(keyword))) {
            sourceCounts.skipped += 1;
            continue;
          }
          const result = await persistOpportunityDraft(persistenceStore, item, {
            source,
            profile: searchProfile,
            now: startedAt,
            isOfficial: Boolean(curated || (discoveryQueryRecord && source.allowedDomains?.length)),
            sourceRecordId,
            sourcePriority: (name) => allPriorities.find((candidate) => candidate.name === name)?.priority ?? 0,
            isOfficialSource: (name) => Boolean(getCuratedSourceMetadata(name) || querySources.some((candidate) => candidate.name === name && candidate.allowedDomains?.length)),
          });
          seenCanonicalUrls.add(result.canonicalUrl);
          summary.opportunitiesFound += 1;
          sourceCounts.discovered += 1;
          if (result.changeType === "new") {
            summary.insertedCount += 1;
            sourceCounts.inserted += 1;
          } else if (result.changeType === "updated") {
            summary.updatedCount += 1;
            sourceCounts.updated += 1;
          } else if (result.changeType === "reopened") {
            summary.reopenedCount += 1;
            sourceCounts.updated += 1;
          } else if (result.changeType === "closed") {
            summary.inactiveCount += 1;
            sourceCounts.updated += 1;
          } else {
            summary.unchangedCount += 1;
          }
          if (result.notificationCandidate) notificationCandidates.push(result.notificationCandidate);
        }

        const existingForSource = await db.select().from(opportunities).where(and(eq(opportunities.sourceName, source.name), eq(opportunities.isActive, true)));
        for (const opportunity of existingForSource) {
          if (seenCanonicalUrls.has(opportunity.canonicalUrl)) continue;
          const stale = nextStaleState(opportunity.missingCheckCount);
          await db.update(opportunities).set({ ...stale, updatedAt: new Date() }).where(eq(opportunities.id, opportunity.id));
          if (!stale.isActive) summary.inactiveCount += 1;
        }

        const completedAt = new Date();
        const healthUpdate = discoveryQueryRecord
          ? db.update(discoveryQueries).set({ lastRunAt: completedAt, lastSuccessfulAt: completedAt, resultCount: sourceCounts.discovered, usefulResultCount: sourceCounts.discovered, updatedAt: completedAt }).where(eq(discoveryQueries.id, discoveryQueryRecord.id))
          : db.update(sources).set({ lastCheckedAt: completedAt, lastSuccessfulAt: completedAt, failureCount: 0, updatedAt: completedAt }).where(eq(sources.id, source.id));
        await Promise.all([
          healthUpdate,
          recordRefreshSourceResult(db, {
            refreshRunId: run.id,
            sourceId: sourceRecordId,
            sourceName: source.name,
            sourceKind: resolvedSourceKind(source),
            status: "completed",
            durationMs: completedAt.getTime() - sourceStartedAt.getTime(),
            discoveredCount: sourceCounts.discovered,
            insertedCount: sourceCounts.inserted,
            updatedCount: sourceCounts.updated,
            skippedCount: sourceCounts.skipped,
          }),
        ]);
      } catch (error) {
        summary.errorCount += 1;
        const completedAt = new Date();
        const message = error instanceof Error ? error.message : "Unknown source error";
        const healthUpdate = discoveryQueryRecord
          ? db.update(discoveryQueries).set({ lastRunAt: completedAt, resultCount: sourceCounts.discovered, usefulResultCount: 0, updatedAt: completedAt }).where(eq(discoveryQueries.id, discoveryQueryRecord.id))
          : db.update(sources).set({ lastCheckedAt: completedAt, failureCount: source.failureCount + 1, updatedAt: completedAt }).where(eq(sources.id, source.id));
        await Promise.all([
          db.insert(refreshErrors).values({ refreshRunId: run.id, sourceId: sourceRecordId, sourceName: source.name, message }),
          healthUpdate,
          recordRefreshSourceResult(db, {
            refreshRunId: run.id,
            sourceId: sourceRecordId,
            sourceName: source.name,
            sourceKind: resolvedSourceKind(source),
            status: "failed",
            durationMs: completedAt.getTime() - sourceStartedAt.getTime(),
            discoveredCount: sourceCounts.discovered,
            insertedCount: sourceCounts.inserted,
            updatedCount: sourceCounts.updated,
            skippedCount: sourceCounts.skipped,
            errorCode: "SOURCE_ERROR",
          }),
        ]);
      }
    })));

    await notifyHighMatch(notificationCandidates).then((count) => {
      summary.notificationCandidateCount = count;
    }).catch(async (error) => {
      summary.errorCount += 1;
      await db.insert(refreshErrors).values({ refreshRunId: run.id, code: "NOTIFICATION_ERROR", message: error instanceof Error ? error.message : "Notification failed" });
    });

    const completedAt = new Date();
    const durationMs = completedAt.getTime() - startedAt.getTime();
    const status = summary.errorCount ? "completed_with_errors" as const : "completed" as const;
    await db.update(refreshRuns).set({
      sourcesChecked: summary.sourcesChecked,
      opportunitiesFound: summary.opportunitiesFound,
      insertedCount: summary.insertedCount,
      updatedCount: summary.updatedCount,
      inactiveCount: summary.inactiveCount,
      errorCount: summary.errorCount,
      status,
      completedAt,
      durationMs,
      summary,
      lockKey: null,
      updatedAt: completedAt,
    }).where(eq(refreshRuns.id, run.id));
    return { runId: run.id, status, ...summary, durationMs };
  } catch (error) {
    const completedAt = new Date();
    await db.update(refreshRuns).set({
      status: "failed",
      completedAt,
      durationMs: completedAt.getTime() - startedAt.getTime(),
      errorCount: summary.errorCount + 1,
      lockKey: null,
      summary: { message: error instanceof Error ? error.message : "Refresh failed" },
      updatedAt: completedAt,
    }).where(eq(refreshRuns.id, run.id));
    throw error;
  }
}
