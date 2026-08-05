import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extractProgramFacts } from "@/lib/programs/extraction";
import { detectOpportunityPage } from "@/lib/programs/detection";

const now = new Date("2026-08-04T12:00:00.000Z");
const fixture = (name: string) => readFileSync(`tests/fixtures/${name}`, "utf8");

describe("official opportunity page detection", () => {
  it("accepts active applications and expression-of-interest pages", () => {
    const facts = extractProgramFacts(fixture("program-expression-interest.html"), "https://innovation.example.edu/fellowship", now);
    expect(detectOpportunityPage({ facts, pageUrl: facts.officialProgramUrl, now }).decision).toBe("accept");
  });

  it("accepts rolling programs with a direct application", () => {
    const facts = extractProgramFacts(fixture("program-rolling.html"), "https://ventures.example.edu/studio", now);
    expect(detectOpportunityPage({ facts, pageUrl: facts.officialProgramUrl, now })).toMatchObject({
      decision: "accept",
      confidence: 0.98,
    });
  });

  it("rejects past cohort recaps and archive noise", () => {
    const facts = extractProgramFacts(fixture("program-past-cohort.html"), "https://innovation.example.edu/news/2024-fellows", now);
    const result = detectOpportunityPage({ facts, pageUrl: facts.officialProgramUrl, now });
    expect(result.decision).toBe("reject");
    expect(result.reasons.join(" ")).toMatch(/past|archive|recap|closed/i);
  });

  it("sends plausible pages with no active-cycle evidence to review", () => {
    const facts = extractProgramFacts("<main><h1>Undergraduate Leadership Fellowship</h1><p>A selective student program.</p></main>", "https://students.example.edu/leadership", now);
    expect(detectOpportunityPage({ facts, pageUrl: facts.officialProgramUrl, now }).decision).toBe("review");
  });

  it("rejects course catalog pages without a selective application signal", () => {
    const facts = extractProgramFacts("<main><h1>Machine Learning Course Catalog</h1><p>Three credits. Enroll through the registrar.</p></main>", "https://catalog.example.edu/courses/ml", now);
    expect(detectOpportunityPage({ facts, pageUrl: facts.officialProgramUrl, now }).decision).toBe("reject");
  });
});
