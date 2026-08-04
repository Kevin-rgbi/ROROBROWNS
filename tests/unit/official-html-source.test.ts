import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { MonitoredSource } from "@/lib/domain";
import {
  extractOfficialProgramCandidates,
  isViableOfficialProgramTitle,
  parseOfficialProgramDetail,
} from "@/lib/sources/official-html";
import type { CuratedSourceDefinition } from "@/lib/sources/registry";

const fixture = (name: string) => readFileSync(join(process.cwd(), "tests", "fixtures", name), "utf8");

const source: MonitoredSource = {
  id: "source-1",
  name: "Official Biomedical Programs",
  company: "Official Cancer Center",
  sourceType: "custom-html",
  sourceUrl: "https://programs.example.edu/programs",
  boardToken: null,
  enabled: true,
  priority: 90,
  lastCheckedAt: null,
  lastSuccessfulAt: null,
  failureCount: 0,
  createdAt: new Date("2026-08-03T00:00:00Z"),
  updatedAt: new Date("2026-08-03T00:00:00Z"),
};

const metadata: CuratedSourceDefinition = {
  name: source.name,
  company: source.company,
  sourceType: source.sourceType,
  sourceUrl: source.sourceUrl,
  priority: source.priority,
  category: "biomedical",
  locationScope: ["New York City"],
  keywordGroups: ["biomedical"],
  detailPageLimit: 5,
  enabledByDefault: true,
};

describe("official HTML discovery", () => {
  it("follows only relevant same-origin program pages", () => {
    const candidates = extractOfficialProgramCandidates(fixture("official-program-index.html"), source, metadata);

    expect(candidates).toEqual([
      {
        title: "Computational Oncology Summer Research Program",
        url: "https://programs.example.edu/programs/computational-oncology-summer",
      },
    ]);
  });

  it("extracts structured detail fields and the official application form", () => {
    const result = parseOfficialProgramDetail(
      fixture("official-program-detail.html"),
      "https://programs.example.edu/programs/computational-oncology-summer",
      source,
    );

    expect(result).toEqual(
      expect.objectContaining({
        position: "Computational Oncology Summer Research Program",
        company: "Official Cancer Center",
        location: "New York, NY",
        paid: true,
        canonicalUrl: "https://programs.example.edu/programs/computational-oncology-summer",
        applyUrl: "https://docs.google.com/forms/d/e/example/viewform",
        eligibility: expect.stringContaining("current full-time undergraduate"),
      }),
    );
    expect(result.deadline?.toISOString()).toBe("2027-01-15T00:00:00.000Z");
  });

  it.each([
    "Frequently Asked Questions",
    "5 Tips to Craft a Standout Internship Application",
    "2024 Symposium Photos",
    "Undergraduate Research Menu",
  ])("rejects non-opportunity detail title %s", (title) => {
    expect(isViableOfficialProgramTitle(title)).toBe(false);
  });
});
