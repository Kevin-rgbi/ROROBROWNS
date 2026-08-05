import { describe, expect, it } from "vitest";
import { SOURCE_TYPES } from "@/lib/domain";
import {
  CURATED_SOURCES,
  sourceConflictUpdateValues,
  syncCuratedSources,
  type CuratedSourceRegistryStore,
} from "@/lib/sources/registry";

describe("curated source registry", () => {
  it("contains unique, bounded, official definitions across every approved category", () => {
    const names = CURATED_SOURCES.map((source) => source.name);
    const urls = CURATED_SOURCES.map((source) => source.sourceUrl);

    expect(new Set(names).size).toBe(names.length);
    expect(new Set(urls).size).toBe(urls.length);
    expect(new Set(CURATED_SOURCES.map((source) => source.category))).toEqual(
      new Set(["government", "research", "biomedical", "industry", "early-career", "funding"]),
    );
    for (const source of CURATED_SOURCES) {
      expect(source.sourceUrl).toMatch(/^https:\/\//);
      expect(SOURCE_TYPES).toContain(source.sourceType);
      expect(source.priority).toBeGreaterThanOrEqual(1);
      expect(source.priority).toBeLessThanOrEqual(100);
      expect(source.keywordGroups.length).toBeGreaterThan(0);
      expect(source.detailPageLimit ?? 20).toBeLessThanOrEqual(20);
      expect(source.allowedDomains.length).toBeGreaterThan(0);
      const parsed = new URL(source.sourceUrl);
      if (/\.(?:edu|cuny\.edu)$/.test(parsed.hostname)) expect(parsed.pathname).not.toBe("/");
    }
  });

  it.each([
    ["Hunter College", "listing_page"],
    ["Stony Brook University", "listing_page"],
    ["New York University", "program_page"],
    ["Yale University", "listing_page"],
    ["Cornell Tech", "program_page"],
    ["Stanford University", "program_page"],
    ["Activate", "program_page"],
  ] as const)("includes a bounded official %s source", (company, kind) => {
    expect(CURATED_SOURCES.some((source) => source.company === company && source.sourceKind === kind)).toBe(true);
  });

  it("never includes administrator controls or health history in conflict updates", () => {
    const update = sourceConflictUpdateValues(CURATED_SOURCES[0], new Date("2026-08-03T08:00:00.000Z"));

    expect(Object.keys(update).sort()).toEqual(
      [
        "allowedDomains", "boardToken", "categoryHints", "company", "crawlDepth", "detailPageLimit", "excludePatterns",
        "includePatterns", "keywordHints", "metadata", "organization", "parser", "priority", "refreshIntervalHours",
        "sourceKind", "sourceType", "sourceUrl", "updatedAt",
      ].sort(),
    );
    expect(update).not.toHaveProperty("enabled");
    expect(update).not.toHaveProperty("failureCount");
    expect(update).not.toHaveProperty("lastCheckedAt");
    expect(update).not.toHaveProperty("lastSuccessfulAt");
  });

  it.each(["NSA Student Programs", "MSK Student Programs", "MLH Fellowship"])(
    "keeps unreachable source %s available for manual review but disabled by default",
    (name) => {
      expect(CURATED_SOURCES.find((source) => source.name === name)?.enabledByDefault).toBe(false);
    },
  );

  it("prefers L'SPACE program details while retaining the official application registry", () => {
    const applications = CURATED_SOURCES.find((source) => source.name === "ASU L'SPACE Applications");
    const programs = CURATED_SOURCES.find((source) => source.name === "ASU L'SPACE Programs");

    expect(applications).toBeDefined();
    expect(programs?.priority).toBeGreaterThan(applications?.priority ?? 0);
  });

  it("synchronizes definitions while preserving stored administrator state", async () => {
    const rows = new Map<string, Record<string, unknown>>([
      [CURATED_SOURCES[0].name, { enabled: false, failureCount: 4, lastCheckedAt: new Date("2026-08-02T08:00:00Z") }],
    ]);
    const store: CuratedSourceRegistryStore = {
      async upsert(insert, update) {
        const existing = rows.get(insert.name);
        rows.set(insert.name, existing ? { ...existing, ...update } : { ...insert });
      },
    };

    await syncCuratedSources(store, new Date("2026-08-03T08:00:00.000Z"));

    expect(rows.get(CURATED_SOURCES[0].name)).toEqual(
      expect.objectContaining({ enabled: false, failureCount: 4, company: CURATED_SOURCES[0].company }),
    );
  });
});
