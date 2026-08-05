import { describe, expect, it } from "vitest";
import type { MonitoredSource, OpportunityInput } from "@/lib/domain";
import type { OpportunityPersistenceStore, PersistenceReviewItem } from "@/lib/refresh/persist-opportunity";
import { persistOpportunityDraft } from "@/lib/refresh/persist-opportunity";
import { DEFAULT_SEARCH_PROFILE } from "@/lib/search-profile/defaults";

type Stored = Awaited<ReturnType<OpportunityPersistenceStore["insert"]>> extends infer T ? Exclude<T, null> : never;
const now = new Date("2026-08-04T12:00:00Z");
const source: MonitoredSource = {
  id: "source-1", name: "Official Programs", company: "Example University", sourceType: "custom-html", sourceKind: "program_page",
  sourceUrl: "https://example.edu/programs", boardToken: null, enabled: true, priority: 90, lastCheckedAt: null, lastSuccessfulAt: null,
  failureCount: 0, createdAt: now, updatedAt: now,
};
const draft: OpportunityInput = {
  company: "Example University", position: "AI Student Fellowship", description: "Current undergraduate students build AI software with a mentor.",
  location: "New York, NY", remoteStatus: "Hybrid", opportunityType: "Fellowship", category: "research", subtype: "fellowship",
  educationLevels: ["undergraduate"], programApplicationState: "open", applicationDeadline: new Date("2026-09-15"),
  officialProgramUrl: "https://example.edu/fellowship", officialApplicationUrl: "https://example.edu/fellowship/apply",
  sourceName: source.name, sourceType: source.sourceType, sourceKind: "program_page", sourceUrl: source.sourceUrl,
  applyUrl: "https://example.edu/fellowship/apply", canonicalUrl: "https://example.edu/fellowship", parserConfidence: 0.92,
};

class MemoryStore implements OpportunityPersistenceStore {
  rows: Stored[] = [];
  observations: Parameters<OpportunityPersistenceStore["observe"]>[0][] = [];
  scores: Parameters<OpportunityPersistenceStore["recordScore"]>[0][] = [];
  reviews: Array<PersistenceReviewItem & { opportunityId: string; sourceId: string | null }> = [];
  updatedIds: string[] = [];

  async findCandidates(identity: Parameters<OpportunityPersistenceStore["findCandidates"]>[0]) {
    return this.rows.filter((row) => row.canonicalUrl === identity.canonicalUrl || row.applyUrl === identity.applicationUrl || row.dedupeKey === identity.programIdentityKey);
  }
  async insert(values: Parameters<OpportunityPersistenceStore["insert"]>[0]) {
    const row = { applicationStatus: "Not Reviewed", privateNotes: null, isDevelopmentSeed: false, createdAt: now, ...values, id: `op-${this.rows.length + 1}` } as Stored;
    this.rows.push(row);
    return row;
  }
  async update(id: string, values: Parameters<OpportunityPersistenceStore["update"]>[1]) {
    this.updatedIds.push(id);
    const index = this.rows.findIndex((row) => row.id === id);
    this.rows[index] = { ...this.rows[index], ...values } as Stored;
    return this.rows[index];
  }
  async observe(input: Parameters<OpportunityPersistenceStore["observe"]>[0]) { this.observations.push(input); }
  async recordScore(input: Parameters<OpportunityPersistenceStore["recordScore"]>[0]) { this.scores.push(input); }
  async createReview(input: PersistenceReviewItem & { opportunityId: string; sourceId: string | null }) { this.reviews.push(input); return `review-${this.reviews.length}`; }
}

const context = { source, profile: DEFAULT_SEARCH_PROFILE, now, isOfficial: true, sourcePriority: () => 90, isOfficialSource: () => true };

describe("shared opportunity persistence", () => {
  it("persists structured fields, score history, and both URL roles", async () => {
    const store = new MemoryStore();
    const result = await persistOpportunityDraft(store, draft, context);
    expect(result.changeType).toBe("new");
    expect(result.opportunity.applicationDeadline?.toISOString()).toBe("2026-09-15T00:00:00.000Z");
    expect(result.opportunity.category).toBe("research");
    expect(store.observations.map((item) => item.urlRole)).toEqual(["overview", "application"]);
    expect(store.scores).toHaveLength(1);
  });

  it("keeps private tracking data and reports an unchanged rediscovery", async () => {
    const store = new MemoryStore();
    const first = await persistOpportunityDraft(store, draft, context);
    store.rows[0] = { ...first.opportunity, applicationStatus: "Applied", privateNotes: "Follow up Friday" } as Stored;
    const second = await persistOpportunityDraft(store, draft, { ...context, now: new Date("2026-08-05") });
    expect(second.changeType).toBe("unchanged");
    expect(second.opportunity).toMatchObject({ applicationStatus: "Applied", privateNotes: "Follow up Friday" });
  });

  it("updates the same URL for a reopened cohort and creates manual review for 2028", async () => {
    const store = new MemoryStore();
    await persistOpportunityDraft(store, { ...draft, cohortYear: 2026, programApplicationState: "closed", applicationDeadline: new Date("2026-08-01") }, context);
    const result = await persistOpportunityDraft(store, { ...draft, cohortYear: 2028, eligibleGraduationYears: [2028] }, { ...context, now: new Date("2026-08-06") });
    expect(result.changeType).toBe("reopened");
    expect(result.reviewItems.some((item) => item.reviewType === "graduation_2028")).toBe(true);
    expect(store.rows).toHaveLength(1);
  });

  it("prefers the exact canonical row when a legacy row shares its application link", async () => {
    const store = new MemoryStore();
    const first = await persistOpportunityDraft(store, draft, context);
    const exact = { ...first.opportunity, id: "exact-canonical" } as Stored;
    const legacy = {
      ...first.opportunity,
      id: "legacy-application-url",
      canonicalUrl: draft.officialApplicationUrl!,
    } as Stored;
    store.rows = [legacy, exact];
    store.updatedIds = [];

    await persistOpportunityDraft(store, draft, { ...context, now: new Date("2026-08-05") });

    expect(store.updatedIds[0]).toBe("exact-canonical");
    expect(store.rows.find((row) => row.id === "legacy-application-url")?.canonicalUrl).toBe(draft.officialApplicationUrl);
  });
});
