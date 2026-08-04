import { describe, expect, it } from "vitest";
import type { MonitoredSource } from "@/lib/domain";
import { extractLspaceProgramUrls, parseLspaceProgramPage } from "@/lib/sources/lspace";

const source: MonitoredSource = {
  id: "lspace",
  name: "ASU L'SPACE Programs",
  company: "ASU L'SPACE",
  sourceType: "custom-html",
  sourceUrl: "https://www.lspace.asu.edu/our-programs",
  boardToken: null,
  enabled: true,
  priority: 95,
  lastCheckedAt: null,
  lastSuccessfulAt: null,
  failureCount: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("L'SPACE source adapter", () => {
  it("discovers official program detail pages and ignores navigation", () => {
    const html = `<a href="/our-programs">Programs</a><a href="/mission-concept-academy">Learn more</a><a href="/mentor-internship">Learn more</a><a href="https://instagram.com/lspace">Instagram</a>`;
    expect(extractLspaceProgramUrls(html, source.sourceUrl)).toEqual([
      "https://www.lspace.asu.edu/mission-concept-academy",
      "https://www.lspace.asu.edu/mentor-internship",
    ]);
  });

  it("preserves the program page while selecting the actual application link", () => {
    const row = parseLspaceProgramPage(`
      <html><head><meta property="og:title" content="Mission Concept Academy (MCA) | L'SPACE Program"></head>
      <body><main><h1>Mission Concept Academy</h1><p>Fall 2026 virtual NASA mission design academy for undergraduate students. Deadline to apply: August 2, 2026.</p><a href="https://lspace-applications.asu.edu/Application-FA26">Click here to apply!</a></main></body></html>
    `, "https://www.lspace.asu.edu/mission-concept-academy", source);
    expect(row?.position).toBe("Mission Concept Academy (MCA)");
    expect(row?.opportunityType).toBe("University Program");
    expect(row?.location).toContain("Virtual");
    expect(row?.canonicalUrl).toBe("https://www.lspace.asu.edu/mission-concept-academy");
    expect(row?.applyUrl).toBe("https://lspace-applications.asu.edu/Application-FA26");
  });
});
