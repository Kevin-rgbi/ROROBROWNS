import { describe, expect, it } from "vitest";
import { DEFAULT_DISCOVERY_QUERIES, discoveryQueryAsSource } from "@/lib/search/queries";

describe("controlled discovery query seeds", () => {
  it("contains stable, unique themes requested for broad program discovery", () => {
    expect(DEFAULT_DISCOVERY_QUERIES.some((item) => item.query.includes("clinical innovation"))).toBe(true);
    expect(DEFAULT_DISCOVERY_QUERIES.some((item) => item.stableKey === "student-founder-accelerator")).toBe(true);
    expect(DEFAULT_DISCOVERY_QUERIES.some((item) => item.allowedDomains.includes("nasa.gov"))).toBe(true);
    expect(new Set(DEFAULT_DISCOVERY_QUERIES.map((item) => item.stableKey)).size).toBe(DEFAULT_DISCOVERY_QUERIES.length);
    expect(DEFAULT_DISCOVERY_QUERIES.every((item) => item.refreshIntervalHours === 168 && item.enabled === false)).toBe(true);
  });

  it("maps enabled database queries into the shared source pipeline", () => {
    const now = new Date("2026-08-04T12:00:00.000Z");
    const source = discoveryQueryAsSource({
      id: "00000000-0000-4000-8000-000000000001",
      stableKey: "nasa-students",
      searchProfileId: null,
      query: "site:nasa.gov student applications",
      allowedDomains: ["nasa.gov"],
      enabled: true,
      refreshIntervalHours: 168,
      priority: 90,
      lastRunAt: null,
      lastSuccessfulAt: null,
      resultCount: 0,
      usefulResultCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    expect(source).toMatchObject({ sourceKind: "search_query", enabled: true, allowedDomains: ["nasa.gov"], boardToken: "site:nasa.gov student applications" });
  });
});
