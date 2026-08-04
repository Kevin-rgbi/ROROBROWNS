import pLimit from "p-limit";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { keywords, opportunities, refreshErrors, refreshRuns, sources } from "@/lib/db/schema";
import { choosePreferredSource, createContentHash, createDedupeKey, createDedupeKeyV2, nextStaleState, preferredSourceFields } from "@/lib/deduplication";
import { upsertOpportunitySource } from "@/lib/deduplication/provenance";
import { analyzeOpportunity } from "@/lib/classification";
import { normalizeOpportunity, matchesKeywords, DEFAULT_OPPORTUNITY_KEYWORDS, DEFAULT_SUBJECT_KEYWORDS, keywordsForGroups } from "@/lib/normalization";
import { notifyHighMatch } from "@/lib/notifications";
import type { NotificationOpportunityCandidate } from "@/lib/notifications/selection";
import { isOpportunityCurrentlyActive } from "@/lib/opportunity-activity";
import { sanitizeDatePosted } from "@/lib/refresh/date-hygiene";
import { classifyOpportunityChange } from "@/lib/refresh/change-detection";
import { scoreOpportunity } from "@/lib/scoring";
import { getSearchProfile } from "@/lib/search-profile";
import { getSourceAdapter } from "@/lib/sources";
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
    await syncCuratedSources(db, startedAt);
    const [enabledSources, customKeywords, searchProfile] = await Promise.all([
      db.select().from(sources).where(eq(sources.enabled, true)).orderBy(desc(sources.priority)),
      db.select().from(keywords).where(eq(keywords.enabled, true)),
      getSearchProfile(),
    ]);
    const customOpportunityKeywords = customKeywords.filter((keyword) => keyword.category === "opportunity").map((keyword) => keyword.value);
    const profileSubjectKeywords = [...searchProfile.targetRoles, ...searchProfile.interests, ...searchProfile.skills, ...customKeywords.filter((keyword) => keyword.category === "subject").map((keyword) => keyword.value)];
    const excludeKeywords = customKeywords.filter((keyword) => keyword.category === "exclude").map((keyword) => keyword.value.toLowerCase());
    const limit = pLimit(4);

    await Promise.all(enabledSources.map((source) => limit(async () => {
      summary.sourcesChecked += 1;
      const seenCanonicalUrls = new Set<string>();
      try {
        const curated = getCuratedSourceMetadata(source.name);
        const groupedKeywords = curated ? keywordsForGroups(curated.keywordGroups) : {
          opportunityKeywords: DEFAULT_OPPORTUNITY_KEYWORDS,
          subjectKeywords: DEFAULT_SUBJECT_KEYWORDS,
        };
        const opportunityKeywords = [...groupedKeywords.opportunityKeywords, ...customOpportunityKeywords];
        const subjectKeywords = [...groupedKeywords.subjectKeywords, ...profileSubjectKeywords];
        const rawItems = await getSourceAdapter(source.sourceType).fetch(source);
        for (const raw of rawItems) {
          const parsed = opportunityInputSchema.safeParse(normalizeOpportunity(raw));
          if (!parsed.success || !matchesKeywords(parsed.data, opportunityKeywords, subjectKeywords)) continue;
          const item = parsed.data;
          if (excludeKeywords.some((keyword) => `${item.position} ${item.description}`.toLowerCase().includes(keyword))) continue;
          const canonicalUrl = item.canonicalUrl ?? item.applyUrl;
          seenCanonicalUrls.add(canonicalUrl);
          summary.opportunitiesFound += 1;
          const legacyDedupeKey = createDedupeKey(item);
          const dedupeKey = createDedupeKeyV2(item);
          const contentHash = createContentHash(item);
          const isCurrentlyActive = isOpportunityCurrentlyActive(item, startedAt);
          const scoring = scoreOpportunity(item, new Date(), searchProfile);
          const decision = analyzeOpportunity({ ...item, isActive: isCurrentlyActive, lastVerified: new Date(), missingCheckCount: 0 }, new Date(), searchProfile);
          // Canonical identity wins before an application URL because general portals can be
          // shared by several distinct programs and must never redirect an unrelated row.
          const [existingByCanonicalUrl] = await db.select().from(opportunities).where(eq(opportunities.canonicalUrl, canonicalUrl)).limit(1);
          const existingByApplicationIdentity = await db.select().from(opportunities).where(and(
            eq(opportunities.applyUrl, item.applyUrl),
            eq(opportunities.company, item.company),
            eq(opportunities.position, item.position),
          ));
          const urlCandidates = [...new Map(
            [existingByCanonicalUrl, ...existingByApplicationIdentity]
              .filter((candidate): candidate is typeof opportunities.$inferSelect => Boolean(candidate))
              .map((candidate) => [candidate.id, candidate]),
          ).values()];
          const sourcePreferenceCandidate = (candidate: typeof opportunities.$inferSelect) => {
            const registered = enabledSources.find((entry) => entry.name === candidate.sourceName);
            return {
              sourceName: candidate.sourceName,
              sourceType: candidate.sourceType,
              sourceUrl: candidate.sourceUrl,
              applyUrl: candidate.applyUrl,
              canonicalUrl: candidate.canonicalUrl,
              priority: registered?.priority ?? 0,
              isOfficial: Boolean(getCuratedSourceMetadata(candidate.sourceName)),
            };
          };
          const existingByUrl = urlCandidates.reduce<typeof opportunities.$inferSelect | undefined>((preferred, candidate) => {
            if (!preferred) return candidate;
            const preferredCandidate = sourcePreferenceCandidate(preferred);
            const candidatePreference = sourcePreferenceCandidate(candidate);
            return choosePreferredSource(preferredCandidate, candidatePreference) === candidatePreference ? candidate : preferred;
          }, undefined);
          const [existingByV2Key] = existingByUrl ? [existingByUrl] : await db.select().from(opportunities).where(eq(opportunities.dedupeKey, dedupeKey)).limit(1);
          const [existingByLegacyKey] = existingByUrl || existingByV2Key ? [existingByUrl ?? existingByV2Key] : await db.select().from(opportunities).where(eq(opportunities.dedupeKey, legacyDedupeKey)).limit(1);
          const existing = existingByUrl ?? existingByV2Key ?? existingByLegacyKey;
          const dateDiscovered = existing?.dateDiscovered ?? startedAt;
          const currentCandidate = existing ? sourcePreferenceCandidate(existing) : undefined;
          const incomingCandidate = {
            sourceName: item.sourceName,
            sourceType: item.sourceType,
            sourceUrl: item.sourceUrl,
            applyUrl: item.applyUrl,
            canonicalUrl,
            priority: source.priority,
            isOfficial: Boolean(curated),
          };
          const incomingIsPreferred = !currentCandidate || choosePreferredSource(currentCandidate, incomingCandidate) === incomingCandidate;
          const preferredFields = currentCandidate
            ? preferredSourceFields(currentCandidate, incomingCandidate)
            : {
              sourceName: item.sourceName,
              sourceType: item.sourceType,
              sourceUrl: item.sourceUrl,
              applyUrl: item.applyUrl,
              canonicalUrl,
            };

          const parsedValues = {
            externalId: item.externalId ?? null,
            company: item.company,
            position: item.position,
            description: item.description,
            shortDescription: item.shortDescription ?? null,
            location: item.location ?? null,
            remoteStatus: item.remoteStatus,
            employmentType: item.employmentType ?? null,
            opportunityType: item.opportunityType,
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
            datePosted: sanitizeDatePosted(item.datePosted, dateDiscovered, startedAt),
            lastVerified: new Date(),
            ...preferredFields,
            sourceType: preferredFields.sourceType ?? item.sourceType,
            dedupeKey,
            matchScore: scoring.score,
            scoreReasons: scoring.reasons,
            contentHash,
            missingCheckCount: 0,
            isActive: isCurrentlyActive,
            updatedAt: new Date(),
          };
          const change = classifyOpportunityChange(existing, parsedValues);

          let opportunityId: string;
          if (existing) {
            const values = !incomingIsPreferred
              ? {
                lastVerified: parsedValues.lastVerified,
                missingCheckCount: 0,
                updatedAt: parsedValues.updatedAt,
              }
              : change.type === "unchanged"
              ? {
                lastVerified: parsedValues.lastVerified,
                dedupeKey,
                matchScore: scoring.score,
                scoreReasons: scoring.reasons,
                missingCheckCount: 0,
                updatedAt: parsedValues.updatedAt,
              }
              : parsedValues;
            await db.update(opportunities).set(values).where(eq(opportunities.id, existing.id));
            opportunityId = existing.id;
            if (!incomingIsPreferred || change.type === "unchanged") summary.unchangedCount += 1;
            if (incomingIsPreferred && change.type === "updated") summary.updatedCount += 1;
            if (incomingIsPreferred && change.type === "reopened") summary.reopenedCount += 1;
            if (incomingIsPreferred && change.type === "closed") summary.inactiveCount += 1;
          } else {
            const [inserted] = await db
              .insert(opportunities)
              .values(parsedValues)
              .onConflictDoNothing({ target: opportunities.canonicalUrl })
              .returning({ id: opportunities.id });
            if (inserted) {
              opportunityId = inserted.id;
              summary.insertedCount += 1;
            } else {
              // Two curated sources can discover the same official URL concurrently.
              // The unique URL constraint chooses the record; provenance still records both sources.
              const [concurrentExisting] = await db
                .select()
                .from(opportunities)
                .where(eq(opportunities.canonicalUrl, canonicalUrl))
                .limit(1);
              if (!concurrentExisting) throw new Error(`Concurrent opportunity insert was not found: ${canonicalUrl}`);
              const concurrentSource = enabledSources.find((candidate) => candidate.name === concurrentExisting.sourceName);
              const conflictPreferredFields = preferredSourceFields(
                {
                  sourceName: concurrentExisting.sourceName,
                  sourceType: concurrentExisting.sourceType,
                  sourceUrl: concurrentExisting.sourceUrl,
                  applyUrl: concurrentExisting.applyUrl,
                  canonicalUrl: concurrentExisting.canonicalUrl,
                  priority: concurrentSource?.priority ?? 0,
                  isOfficial: Boolean(getCuratedSourceMetadata(concurrentExisting.sourceName)),
                },
                {
                  sourceName: item.sourceName,
                  sourceType: item.sourceType,
                  sourceUrl: item.sourceUrl,
                  applyUrl: item.applyUrl,
                  canonicalUrl,
                  priority: source.priority,
                  isOfficial: Boolean(curated),
                },
              );
              await db.update(opportunities).set({
                ...conflictPreferredFields,
                lastVerified: parsedValues.lastVerified,
                missingCheckCount: 0,
                updatedAt: parsedValues.updatedAt,
              }).where(eq(opportunities.id, concurrentExisting.id));
              opportunityId = concurrentExisting.id;
              summary.unchangedCount += 1;
            }
          }
          if (incomingIsPreferred && change.notificationEligible && isCurrentlyActive) {
            const text = `${item.position} ${item.description}`.toLowerCase();
            notificationCandidates.push({
              company: item.company,
              position: item.position,
              applyUrl: item.applyUrl,
              matchScore: scoring.score,
              scoreReasons: scoring.reasons,
              missingInformation: decision.missingInformation,
              deadline: item.deadline ?? null,
              changeType: change.type,
              rollingOrEarlyClose: /\b(rolling|applications? may close early|apply early|reviewed as received)\b/.test(text),
              underclassProgram: Boolean(item.freshmanEligible || item.sophomoreEligible || /\b(freshm[ae]n|sophomore|underclassm[ae]n|first[- ]years?)\b/.test(text)),
              exceptionalRelevant: scoring.reasons.some((entry) => ["computational-biomedical", "technical-alignment"].includes(entry.code)),
              finalClassification: decision.finalClassification,
              dateDiscovered,
            });
          }
          await upsertOpportunitySource(db, {
            opportunityId,
            sourceId: source.id,
            sourceName: item.sourceName,
            sourceUrl: item.sourceUrl,
            discoveredUrl: canonicalUrl,
            contentHash,
            isOfficial: Boolean(curated),
          }, startedAt);
        }

        const existingForSource = await db.select().from(opportunities).where(and(eq(opportunities.sourceName, source.name), eq(opportunities.isActive, true)));
        for (const opportunity of existingForSource) {
          if (!seenCanonicalUrls.has(opportunity.canonicalUrl)) {
            const stale = nextStaleState(opportunity.missingCheckCount);
            await db.update(opportunities).set({ ...stale, updatedAt: new Date() }).where(eq(opportunities.id, opportunity.id));
            if (!stale.isActive) summary.inactiveCount += 1;
          }
        }
        await db.update(sources).set({ lastCheckedAt: new Date(), lastSuccessfulAt: new Date(), failureCount: 0, updatedAt: new Date() }).where(eq(sources.id, source.id));
      } catch (error) {
        summary.errorCount += 1;
        const message = error instanceof Error ? error.message : "Unknown source error";
        await Promise.all([
          db.insert(refreshErrors).values({ refreshRunId: run.id, sourceId: source.id, sourceName: source.name, message }),
          db.update(sources).set({ lastCheckedAt: new Date(), failureCount: source.failureCount + 1, updatedAt: new Date() }).where(eq(sources.id, source.id)),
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
    await db.update(refreshRuns).set({ status: "failed", completedAt, durationMs: completedAt.getTime() - startedAt.getTime(), errorCount: summary.errorCount + 1, lockKey: null, summary: { message: error instanceof Error ? error.message : "Refresh failed" }, updatedAt: completedAt }).where(eq(refreshRuns.id, run.id));
    throw error;
  }
}
