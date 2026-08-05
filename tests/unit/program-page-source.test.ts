import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { MonitoredSource } from "@/lib/domain";
import { parseProgramPage } from "@/lib/sources/program-page";

const now = new Date("2026-08-04T12:00:00.000Z");
const fixture = (name: string) => readFileSync(`tests/fixtures/${name}`, "utf8");
const source: MonitoredSource = {
  id: "program-source",
  name: "Official Innovation Programs",
  company: "Example University",
  sourceType: "custom-html",
  sourceKind: "program_page",
  sourceUrl: "https://innovation.example.edu/programs",
  boardToken: null,
  enabled: true,
  priority: 90,
  lastCheckedAt: null,
  lastSuccessfulAt: null,
  failureCount: 0,
  createdAt: now,
  updatedAt: now,
};

describe("program page adapter", () => {
  it("normalizes an official founder program into the shared opportunity model", () => {
    const result = parseProgramPage(fixture("program-founder-accelerator.html"), "https://innovation.example.edu/founders", source, now);
    expect(result.detection.decision).toBe("accept");
    expect(result.input).toMatchObject({
      company: "Example University",
      category: "entrepreneurship",
      subtype: "accelerator",
      fundingAmount: "$5,000",
      officialApplicationUrl: "https://apply.example.edu/form",
      applyUrl: "https://apply.example.edu/form",
      sourceKind: "program_page",
      programApplicationState: "open",
    });
    expect(result.input.educationLevels).toContain("undergraduate");
  });

  it("keeps review metadata for plausible pages without publishing them automatically", () => {
    const result = parseProgramPage("<main><h1>Student Leadership Fellowship</h1><p>Learn about the program.</p></main>", "https://innovation.example.edu/leadership", source, now);
    expect(result.detection.decision).toBe("review");
    expect(result.input.officialProgramUrl).toBe("https://innovation.example.edu/leadership");
  });
});
