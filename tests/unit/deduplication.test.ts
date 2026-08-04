import { describe, expect, it } from "vitest";
import {
  canonicalizeUrl,
  choosePreferredSource,
  createDedupeKey,
  createDedupeKeyV2,
  nextStaleState,
  preferredSourceFields,
} from "@/lib/deduplication";

describe("deduplication", () => {
  it("removes tracking parameters and fragments", () => expect(canonicalizeUrl("https://EXAMPLE.com/jobs/1/?utm_source=x&ref=home#apply")).toBe("https://example.com/jobs/1"));
  it("normalizes company, title, and location", () => expect(createDedupeKey({ company: "Acme, Inc.", position: "Software Intern", location: "New York, NY" })).toBe(createDedupeKey({ company: "ACME INC", position: "software-intern", location: "new york ny" })));
  it("marks an opportunity inactive only on the third miss", () => {
    expect(nextStaleState(0)).toEqual({ missingCheckCount: 1, isActive: true });
    expect(nextStaleState(1)).toEqual({ missingCheckCount: 2, isActive: true });
    expect(nextStaleState(2)).toEqual({ missingCheckCount: 3, isActive: false });
  });

  it("matches the same opportunity across an ATS and official page for one term", () => {
    expect(createDedupeKeyV2({ company: "NASA", position: "Software Intern", location: "New York, NY", semester: "Summer 2027", programYear: 2027 }))
      .toBe(createDedupeKeyV2({ company: "nasa", position: "Software Internship", location: "New York NY", semester: "Summer 2027", programYear: null }));
  });

  it("keeps different program cycles distinct", () => {
    const base = { company: "NASA", position: "Software Intern", location: "New York, NY" };
    expect(createDedupeKeyV2({ ...base, semester: "Summer 2027", programYear: 2027 }))
      .not.toBe(createDedupeKeyV2({ ...base, semester: "Summer 2028", programYear: 2028 }));
  });

  it("prefers higher-priority official source metadata", () => {
    const current = { sourceName: "Aggregator", sourceUrl: "https://aggregator.example/jobs", applyUrl: "https://aggregator.example/apply", canonicalUrl: "https://aggregator.example/jobs/1", priority: 100, isOfficial: false };
    const incoming = { sourceName: "NASA", sourceUrl: "https://nasa.gov/internships", applyUrl: "https://stemgateway.nasa.gov/apply", canonicalUrl: "https://nasa.gov/internships/software", priority: 90, isOfficial: true };

    expect(choosePreferredSource(current, incoming)).toBe(incoming);
    expect(preferredSourceFields(current, incoming)).toEqual({
      sourceName: incoming.sourceName,
      sourceUrl: incoming.sourceUrl,
      applyUrl: incoming.applyUrl,
      canonicalUrl: incoming.canonicalUrl,
    });
  });

  it("accepts refreshed URLs from the same source", () => {
    const current = { sourceName: "NASA", sourceUrl: "https://nasa.gov/internships", applyUrl: "https://nasa.gov/old", canonicalUrl: "https://nasa.gov/program", priority: 90, isOfficial: true };
    const incoming = { ...current, applyUrl: "https://stemgateway.nasa.gov/opportunities" };

    expect(choosePreferredSource(current, incoming)).toBe(incoming);
  });

  it("limits source preference updates to automated source fields", () => {
    const current = { sourceName: "Existing", sourceUrl: "https://old.example", applyUrl: "https://old.example/apply", canonicalUrl: "https://old.example/1", priority: 50, isOfficial: false };
    const incoming = { sourceName: "Official", sourceUrl: "https://official.example", applyUrl: "https://official.example/apply", canonicalUrl: "https://official.example/1", priority: 80, isOfficial: true };
    const existing = { applicationStatus: "Applied", privateNotes: "Follow up Tuesday", dateDiscovered: new Date("2026-07-01T00:00:00Z") };

    expect({ ...existing, ...preferredSourceFields(current, incoming) }).toEqual(expect.objectContaining(existing));
    expect(preferredSourceFields(current, incoming)).not.toHaveProperty("applicationStatus");
    expect(preferredSourceFields(current, incoming)).not.toHaveProperty("privateNotes");
    expect(preferredSourceFields(current, incoming)).not.toHaveProperty("dateDiscovered");
  });
});
