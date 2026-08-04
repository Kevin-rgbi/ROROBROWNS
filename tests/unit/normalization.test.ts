import { describe, expect, it } from "vitest";
import { matchesKeywords, normalizeOpportunity } from "@/lib/normalization";
import { cleanText, extractEligibilitySummary, inferOpportunityType, inferRemoteStatus, parseDeadline, parseEligibility, parseGpa, parseGraduationYear } from "@/lib/normalization/parsers";

const base = {
  company: " Acme  Labs ", position: "AI Software Intern", description: "<p>Summer 2027. Open to freshmen and sophomores. Minimum GPA: 3.0. Computer science or engineering majors. Apply by January 15, 2027.</p>",
  location: "New York, NY · Hybrid", sourceName: "Acme", sourceType: "greenhouse" as const,
  sourceUrl: "https://boards.greenhouse.io/acme", applyUrl: "https://boards.greenhouse.io/acme/jobs/1?utm_source=test",
};

describe("opportunity normalization", () => {
  it("normalizes fields and extracts eligibility", () => {
    const item = normalizeOpportunity(base);
    expect(item.company).toBe("Acme Labs");
    expect(item.remoteStatus).toBe("Hybrid");
    expect(item.opportunityType).toBe("Internship");
    expect(item.semester).toBe("Summer 2027");
    expect(item.minimumGpa).toBe(3);
    expect(item.freshmanEligible).toBe(true);
    expect(item.sophomoreEligible).toBe(true);
    expect(item.requiredMajor).toBe("Computer science or engineering majors");
    expect(item.eligibility).toContain("Open to freshmen and sophomores");
    expect(item.eligibility?.length).toBeLessThan(500);
    expect(item.canonicalUrl).not.toContain("utm_source");
  });

  it("matches both opportunity and subject vocabulary", () => {
    expect(matchesKeywords(normalizeOpportunity(base))).toBe(true);
    expect(matchesKeywords(normalizeOpportunity({ ...base, position: "Retail Cashier", description: "Customer service role" }))).toBe(false);
    expect(matchesKeywords(normalizeOpportunity({ ...base, position: "International Software Engineer", description: "Internal technology platform" }))).toBe(false);
    expect(matchesKeywords(normalizeOpportunity({ ...base, position: "L'SPACE Mission Concept Academy", description: "NASA-funded virtual undergraduate space mission design program." }))).toBe(true);
  });

  it("keeps the official detail page separate from the application form", () => {
    const item = normalizeOpportunity({ ...base, canonicalUrl: "https://example.com/program/mca", applyUrl: "https://forms.gle/example-application" });
    expect(item.canonicalUrl).toBe("https://example.com/program/mca");
    expect(item.applyUrl).toBe("https://forms.gle/example-application");
  });
});

describe("text parsers", () => {
  it("repairs mojibake and escaped HTML before cleaning text", () => expect(cleanText("&lt;p&gt;Don‚Äôt ship raw HTML &amp; broken dashes‚Äîplease&lt;/p&gt;")).toBe("Don't ship raw HTML & broken dashes—please"));
  it("classifies internship title signals before research text", () => expect(inferOpportunityType("AI Builder Intern", "This isn't a research internship. Build AI products.")).toBe("Internship"));
  it.each([
    ["Women in Aerospace Scholarship", "Scholarship"],
    ["NASA Student Challenge", "Competition"],
    ["Space Technology Conference", "Conference"],
    ["Founders Accelerator", "Accelerator"],
    ["Climate Data Hackathon", "Hackathon"],
    ["L'SPACE Mission Concept Academy", "University Program"],
  ])("classifies %s as %s", (title, expected) => expect(inferOpportunityType(title)).toBe(expected));
  it("does not infer special programs from employer boilerplate", () => expect(inferOpportunityType("Technical Escalations Engineer", "Competitive compensation and annual industry conferences.")).toBe("Other"));
  it("classifies copied anchor-day language as hybrid", () => expect(inferRemoteStatus("Remote-friendly, but employees must attend the office on designated anchor days.")).toBe("Hybrid"));
  it("parses GPA requirements", () => expect(parseGpa("Minimum GPA of 3.25 required")).toBe(3.25));
  it("parses GPA fraction requirements", () => expect(parseGpa("3.5/4.0 GPA preferred")).toBe(3.5));
  it("parses graduation years only from requirement context", () => {
    expect(parseGraduationYear("Graduating in 2027 or 2028")).toBe("2027, 2028");
    expect(parseGraduationYear("Summer 2027 internship. Apply by January 15, 2027.")).toBeNull();
  });
  it("extracts freshman and sophomore eligibility", () => expect(parseEligibility("All undergraduate students may apply")).toEqual({ freshmanEligible: true, sophomoreEligible: true }));
  it("parses a stated deadline", () => expect(parseDeadline("Applications close: January 15, 2027")?.toISOString().slice(0, 10)).toBe("2027-01-15"));
  it("parses L'SPACE deadline-to-apply phrasing", () => expect(parseDeadline("Deadline to Apply: 8/2/26, by 11:59 PM PT")?.toISOString().slice(0, 10)).toBe("2026-08-02"));
  it("extracts structured eligibility snippets instead of the whole description", () => {
    const summary = extractEligibilitySummary("Build a lot of product features. Requirements: current undergraduate student. Must have work authorization. Minimum GPA 3.0. This unrelated sentence should stay out.");
    expect(summary).toContain("current undergraduate student");
    expect(summary).toContain("Minimum GPA 3.0");
    expect(summary).not.toContain("Build a lot of product features");
  });
});
