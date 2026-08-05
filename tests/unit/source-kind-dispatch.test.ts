import { describe, expect, it } from "vitest";
import type { MonitoredSource } from "@/lib/domain";
import { calendarAdapter } from "@/lib/sources/calendar";
import { feedAdapter } from "@/lib/sources/feed";
import { getSourceAdapter } from "@/lib/sources";
import { listingPageAdapter } from "@/lib/sources/listing-page";
import { programPageAdapter } from "@/lib/sources/program-page";
import { sitemapAdapter } from "@/lib/sources/sitemap";

const now = new Date("2026-08-04T12:00:00.000Z");
const source = (sourceKind: MonitoredSource["sourceKind"]): MonitoredSource => ({
  id: "source-1",
  name: "Official programs",
  company: "Example",
  sourceType: "custom-html",
  sourceKind,
  sourceUrl: "https://example.edu/programs",
  boardToken: null,
  enabled: true,
  priority: 1,
  lastCheckedAt: null,
  lastSuccessfulAt: null,
  failureCount: 0,
  createdAt: now,
  updatedAt: now,
});

describe("source-kind dispatch", () => {
  it.each([
    ["program_page", programPageAdapter],
    ["listing_page", listingPageAdapter],
    ["rss", feedAdapter],
    ["sitemap", sitemapAdapter],
    ["calendar", calendarAdapter],
  ] as const)("dispatches %s sources", (kind, adapter) => {
    expect(getSourceAdapter(source(kind))).toBe(adapter);
  });

  it("keeps legacy source-type dispatch for existing rows", () => {
    expect(getSourceAdapter(source(null))).toBeDefined();
  });
});
