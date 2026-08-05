import { describe, expect, it } from "vitest";
import {
  DISCOVERY_CHANNELS,
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_SUBTYPES,
  PROGRAM_APPLICATION_STATES,
  SOURCE_KINDS,
} from "@/lib/domain";
import { legacyOpportunityType, legacySourceType } from "@/lib/programs/compatibility";
import { opportunityInputSchema, sourceCreateSchema } from "@/lib/validation/schemas";

const opportunity = {
  company: "University Innovation Center",
  position: "Student Founder Fellowship",
  description: "Applications are open to undergraduate founders.",
  sourceName: "Innovation programs",
  sourceType: "custom-html" as const,
  sourceUrl: "https://innovation.example.edu/programs",
  applyUrl: "https://innovation.example.edu/apply",
};

describe("nontraditional opportunity types", () => {
  it("exports the approved category, subtype, source-kind, state, and channel values", () => {
    expect(OPPORTUNITY_CATEGORIES).toContain("entrepreneurship");
    expect(OPPORTUNITY_SUBTYPES).toContain("venture_studio");
    expect(SOURCE_KINDS).toContain("sitemap");
    expect(PROGRAM_APPLICATION_STATES).toContain("expression_of_interest");
    expect(DISCOVERY_CHANNELS).toContain("social_signal");
  });

  it("maps new values to backward-compatible legacy enums", () => {
    expect(legacyOpportunityType("founder_program")).toBe("Accelerator");
    expect(legacyOpportunityType("scholarship")).toBe("Scholarship");
    expect(legacyOpportunityType("government_program")).toBe("University Program");
    expect(legacySourceType("greenhouse")).toBe("greenhouse");
    expect(legacySourceType("rss")).toBe("custom-html");
    expect(legacySourceType("search_query")).toBe("custom-json");
  });

  it("validates structured opportunity and source configuration values", () => {
    const parsed = opportunityInputSchema.parse({
      ...opportunity,
      category: "entrepreneurship",
      subtype: "founder_program",
      sourceKind: "program_page",
      initialDiscoveryChannel: "official_program_page",
      programApplicationState: "open",
      educationLevels: ["undergraduate"],
      requiresEssay: true,
    });
    expect(parsed.subtype).toBe("founder_program");

    const source = sourceCreateSchema.parse({
      name: "Innovation fellowships",
      company: "Example University",
      sourceType: "custom-html",
      sourceKind: "listing_page",
      sourceUrl: "https://innovation.example.edu/fellowships",
      allowedDomains: ["innovation.example.edu"],
      includePatterns: ["/fellowship"],
      excludePatterns: ["/alumni"],
      refreshIntervalHours: 48,
    });
    expect(source.sourceKind).toBe("listing_page");
  });

  it("rejects unknown category and source-kind values", () => {
    expect(opportunityInputSchema.safeParse({ ...opportunity, category: "viral_social_post" }).success).toBe(false);
    expect(sourceCreateSchema.safeParse({
      name: "Bad source",
      company: "Bad source",
      sourceType: "custom-html",
      sourceKind: "unbounded_crawler",
      sourceUrl: "https://example.edu/programs",
    }).success).toBe(false);
  });
});
