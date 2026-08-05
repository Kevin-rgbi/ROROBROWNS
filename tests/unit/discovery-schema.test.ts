import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  discoveryQueries,
  discoveryReviewItems,
  missedOpportunities,
  notificationEvents,
  opportunities,
  opportunityScoreEvents,
  opportunitySources,
  refreshSourceResults,
  sources,
} from "@/lib/db/schema";

describe("discovery database schema", () => {
  it("adds structured program fields without removing legacy columns", () => {
    expect(opportunities.category.name).toBe("category");
    expect(opportunities.subtype.name).toBe("subtype");
    expect(opportunities.applicationDeadline.name).toBe("application_deadline");
    expect(opportunities.priorityDeadline.name).toBe("priority_deadline");
    expect(opportunities.officialApplicationUrl.name).toBe("official_application_url");
    expect(opportunities.applicationStatus.name).toBe("application_status");
    expect(opportunities.privateNotes.name).toBe("private_notes");
  });

  it("adds source configuration and richer provenance", () => {
    expect(sources.sourceKind.name).toBe("source_kind");
    expect(sources.refreshIntervalHours.name).toBe("refresh_interval_hours");
    expect(opportunitySources.discoveryChannel.name).toBe("discovery_channel");
    expect(opportunitySources.urlRole.name).toBe("url_role");
  });

  it("defines additive discovery operational tables", () => {
    expect(discoveryQueries.query.name).toBe("query");
    expect(missedOpportunities.submittedUrl.name).toBe("submitted_url");
    expect(discoveryReviewItems.reviewType.name).toBe("review_type");
    expect(refreshSourceResults.durationMs.name).toBe("duration_ms");
    expect(notificationEvents.fingerprint.name).toBe("fingerprint");
    expect(opportunityScoreEvents.score.name).toBe("score");
  });

  it("keeps migrations additive for pre-existing application tables", () => {
    const fields = readFileSync("drizzle/0007_nontraditional_opportunities.sql", "utf8");
    const operations = readFileSync("drizzle/0008_discovery_operations.sql", "utf8");
    expect(fields).toContain("ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS category text");
    expect(operations).toContain("CREATE TABLE IF NOT EXISTS missed_opportunities");
    expect(`${fields}\n${operations}`).not.toMatch(/DROP\s+(?:TABLE|COLUMN)/i);
  });
});
