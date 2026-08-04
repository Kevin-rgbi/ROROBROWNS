import { describe, expect, it } from "vitest";
import {
  observeOpportunitySource,
  type OpportunitySourceObservation,
  type OpportunitySourceStore,
} from "@/lib/deduplication/provenance";

class FakeOpportunitySourceStore implements OpportunitySourceStore {
  readonly rows = new Map<string, OpportunitySourceObservation>();

  async upsert(observation: OpportunitySourceObservation) {
    const identity = `${observation.opportunityId}|${observation.discoveredUrl}`;
    const existing = this.rows.get(identity);
    this.rows.set(identity, existing ? { ...observation, firstSeenAt: existing.firstSeenAt } : observation);
  }
}

describe("opportunity source provenance", () => {
  it("uses opportunity and discovered URL as its identity", async () => {
    const store = new FakeOpportunitySourceStore();
    const firstSeenAt = new Date("2026-08-03T08:00:00.000Z");

    await observeOpportunitySource(
      store,
      {
        opportunityId: "opportunity-1",
        sourceId: "source-1",
        sourceName: "NASA Internships",
        sourceUrl: "https://www.nasa.gov/learning-resources/internship-programs/",
        discoveredUrl: "https://stemgateway.nasa.gov/s/course-offering/a0BSJ000000Cl4D2AS/",
        contentHash: "hash-1",
        isOfficial: true,
      },
      firstSeenAt,
    );

    expect([...store.rows.values()]).toEqual([
      expect.objectContaining({
        opportunityId: "opportunity-1",
        sourceName: "NASA Internships",
        isOfficial: true,
        firstSeenAt,
        lastSeenAt: firstSeenAt,
      }),
    ]);
  });

  it("advances last-seen metadata without creating a second row", async () => {
    const store = new FakeOpportunitySourceStore();
    const firstSeenAt = new Date("2026-08-03T08:00:00.000Z");
    const lastSeenAt = new Date("2026-08-04T08:00:00.000Z");
    const base = {
      opportunityId: "opportunity-1",
      sourceId: "source-1",
      sourceName: "NASA Internships",
      sourceUrl: "https://www.nasa.gov/learning-resources/internship-programs/",
      discoveredUrl: "https://stemgateway.nasa.gov/s/course-offering/a0BSJ000000Cl4D2AS/",
      contentHash: "hash-1",
      isOfficial: true,
    };

    await observeOpportunitySource(store, base, firstSeenAt);
    await observeOpportunitySource(
      store,
      { ...base, sourceId: "source-2", sourceName: "NASA STEM Gateway", contentHash: "hash-2" },
      lastSeenAt,
    );

    expect(store.rows).toHaveLength(1);
    expect([...store.rows.values()][0]).toEqual(
      expect.objectContaining({
        sourceId: "source-2",
        sourceName: "NASA STEM Gateway",
        contentHash: "hash-2",
        firstSeenAt,
        lastSeenAt,
      }),
    );
  });
});
