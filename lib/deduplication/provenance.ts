import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { opportunitySources } from "@/lib/db/schema";
import type { DiscoveryChannel, OpportunityUrlRole } from "@/lib/domain";

export type OpportunitySourceObservationInput = {
  opportunityId: string;
  sourceId: string | null;
  sourceName: string;
  sourceUrl: string;
  discoveredUrl: string;
  contentHash: string;
  isOfficial: boolean;
  discoveryChannel?: DiscoveryChannel | null;
  referringUrl?: string | null;
  discoveryQuery?: string | null;
  urlRole?: OpportunityUrlRole | null;
  parserConfidence?: number | null;
};

export type OpportunitySourceObservation = OpportunitySourceObservationInput & {
  firstSeenAt: Date;
  lastSeenAt: Date;
};

export interface OpportunitySourceStore {
  upsert(observation: OpportunitySourceObservation): Promise<void>;
}

export async function observeOpportunitySource(
  store: OpportunitySourceStore,
  input: OpportunitySourceObservationInput,
  observedAt = new Date(),
) {
  await store.upsert({
    ...input,
    discoveryChannel: input.discoveryChannel ?? "official_listing",
    referringUrl: input.referringUrl ?? input.sourceUrl,
    discoveryQuery: input.discoveryQuery ?? null,
    urlRole: input.urlRole ?? "overview",
    parserConfidence: input.parserConfidence ?? null,
    firstSeenAt: observedAt,
    lastSeenAt: observedAt,
  });
}

type Database = ReturnType<typeof getDb>;

export function createDrizzleOpportunitySourceStore(database: Database): OpportunitySourceStore {
  return {
    async upsert(observation) {
      await database
        .insert(opportunitySources)
        .values(observation)
        .onConflictDoUpdate({
          target: [opportunitySources.opportunityId, opportunitySources.discoveredUrl],
          set: {
            sourceId: observation.sourceId,
            sourceName: observation.sourceName,
            sourceUrl: observation.sourceUrl,
            isOfficial: observation.isOfficial,
            lastSeenAt: observation.lastSeenAt,
            contentHash: observation.contentHash,
            discoveryChannel: observation.discoveryChannel,
            referringUrl: observation.referringUrl,
            discoveryQuery: observation.discoveryQuery,
            urlRole: observation.urlRole,
            parserConfidence: observation.parserConfidence,
          },
        });
    },
  };
}

export async function upsertOpportunitySource(
  database: Database,
  input: OpportunitySourceObservationInput,
  observedAt = new Date(),
) {
  return observeOpportunitySource(createDrizzleOpportunitySourceStore(database), input, observedAt);
}

export async function backfillOpportunitySources(database: Database) {
  await database.execute(sql`
    INSERT INTO opportunity_sources (
      opportunity_id,
      source_id,
      source_name,
      source_url,
      discovered_url,
      is_official,
      first_seen_at,
      last_seen_at,
      content_hash
    )
    SELECT
      opportunity.id,
      source.id,
      opportunity.source_name,
      opportunity.source_url,
      opportunity.canonical_url,
      true,
      opportunity.date_discovered,
      opportunity.last_verified,
      opportunity.content_hash
    FROM opportunities AS opportunity
    LEFT JOIN sources AS source ON source.name = opportunity.source_name
    ON CONFLICT (opportunity_id, discovered_url) DO NOTHING
  `);
}
