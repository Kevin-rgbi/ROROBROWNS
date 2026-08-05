import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { MonitoredSource } from "@/lib/domain";
import { extractListingCandidates } from "@/lib/sources/listing-page";

const now = new Date("2026-08-04T12:00:00.000Z");
const source: MonitoredSource = {
  id: "listing-source",
  name: "Innovation Listings",
  company: "Example University",
  sourceType: "custom-html",
  sourceKind: "listing_page",
  sourceUrl: "https://innovation.example.edu/opportunities",
  allowedDomains: ["innovation.example.edu"],
  includePatterns: ["/programs/"],
  excludePatterns: ["privacy", "about"],
  detailPageLimit: 2,
  boardToken: null,
  enabled: true,
  priority: 90,
  lastCheckedAt: null,
  lastSuccessfulAt: null,
  failureCount: 0,
  createdAt: now,
  updatedAt: now,
};

describe("listing page discovery", () => {
  it("returns bounded official candidates and rejects navigation and foreign domains", () => {
    const html = readFileSync("tests/fixtures/program-listing.html", "utf8");
    expect(extractListingCandidates(html, source)).toEqual([
      { title: "AI Fellows Program", url: "https://innovation.example.edu/programs/ai-fellows" },
      { title: "Student Founder Accelerator", url: "https://innovation.example.edu/programs/founder-accelerator" },
    ]);
  });
});
