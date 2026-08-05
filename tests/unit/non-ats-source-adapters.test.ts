import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { MonitoredSource } from "@/lib/domain";
import { parseCalendar } from "@/lib/sources/calendar";
import { parseFeed } from "@/lib/sources/feed";
import { isRobotsAllowed } from "@/lib/sources/robots";
import { parseSitemap } from "@/lib/sources/sitemap";

const fixture = (name: string) => readFileSync(`tests/fixtures/${name}`, "utf8");
const now = new Date("2026-08-04T12:00:00.000Z");
const source: MonitoredSource = {
  id: "source-1",
  name: "Innovation Programs",
  company: "Example University",
  sourceType: "custom-html",
  sourceKind: "sitemap",
  sourceUrl: "https://innovation.example.edu/sitemap.xml",
  allowedDomains: ["innovation.example.edu"],
  includePatterns: ["/programs/"],
  excludePatterns: ["/about"],
  boardToken: null,
  enabled: true,
  priority: 90,
  lastCheckedAt: null,
  lastSuccessfulAt: null,
  failureCount: 0,
  createdAt: now,
  updatedAt: now,
};

describe("non-ATS discovery adapters", () => {
  it("parses bounded Atom entries on approved official domains", () => {
    expect(parseFeed(fixture("program-feed.xml"), source)).toEqual([{
      title: "Applications Open for AI Fellows",
      url: "https://innovation.example.edu/programs/ai-fellows",
      publishedAt: new Date("2026-08-03T14:00:00.000Z"),
    }]);
  });

  it("filters sitemap URLs through source rules", () => {
    expect(parseSitemap(fixture("program-sitemap.xml"), source)).toEqual([
      "https://innovation.example.edu/programs/ai-fellows",
    ]);
  });

  it("keeps only qualifying selective calendar events", () => {
    const events = parseCalendar(fixture("program-calendar.ics"), { ...source, sourceKind: "calendar" });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      title: "Student AI Hackathon Applications",
      url: "https://innovation.example.edu/hackathon/apply",
      location: "New York, NY",
    });
    expect(events[0].startAt.toISOString()).toBe("2026-09-12T14:00:00.000Z");
  });

  it("honors the longest matching OpportunityMonitor robots rule", () => {
    const rules = [
      "User-agent: *",
      "Disallow: /private/",
      "Allow: /private/programs/public/",
      "User-agent: OpportunityMonitor",
      "Disallow: /drafts/",
      "Allow: /drafts/approved/",
    ].join("\n");
    expect(isRobotsAllowed(rules, "/private/programs/public/fellowship")).toBe(true);
    expect(isRobotsAllowed(rules, "/drafts/program")).toBe(false);
    expect(isRobotsAllowed(rules, "/drafts/approved/program")).toBe(true);
  });
});
