import { describe, expect, it, vi } from "vitest";
import type { OpportunityInput } from "@/lib/domain";
import { reportMissedOpportunity, type MissedOpportunityDependencies } from "@/lib/missed-opportunities";

const opportunity: OpportunityInput = {
  company: "Example University", position: "AI Fellowship", description: "Current undergraduates may apply.",
  category: "research", subtype: "fellowship", educationLevels: ["undergraduate"], programApplicationState: "open",
  sourceName: "Manual official-page report", sourceType: "custom-html", sourceKind: "program_page",
  sourceUrl: "https://innovation.example.edu/fellowship", applyUrl: "https://innovation.example.edu/apply",
  canonicalUrl: "https://innovation.example.edu/fellowship", officialProgramUrl: "https://innovation.example.edu/fellowship",
};

describe("missed opportunity reporting", () => {
  it("normalizes the official page, persists it, diagnoses coverage, and creates review", async () => {
    const deps: MissedOpportunityDependencies = {
      findSource: vi.fn().mockResolvedValue(null),
      loadOpportunity: vi.fn().mockResolvedValue(opportunity),
      persist: vi.fn().mockResolvedValue({ opportunityId: "opportunity-1", changeType: "new" }),
      recordMissed: vi.fn().mockResolvedValue("missed-1"),
      createReview: vi.fn().mockResolvedValue("review-1"),
    };
    const result = await reportMissedOpportunity({
      url: "https://innovation.example.edu/fellowship",
      discoveredVia: "instagram",
      notes: "Saw the official announcement on Instagram.",
    }, deps);
    expect(result).toEqual({
      opportunityId: "opportunity-1",
      missedId: "missed-1",
      alreadyKnown: false,
      reviewItemId: "review-1",
      sourceGap: "official_domain_not_monitored",
    });
    expect(deps.loadOpportunity).toHaveBeenCalledOnce();
    expect(deps.recordMissed).toHaveBeenCalledWith(expect.objectContaining({ alreadyKnown: false, sourceGap: "official_domain_not_monitored" }));
  });

  it("marks rediscovered known opportunities without duplicating them", async () => {
    const deps: MissedOpportunityDependencies = {
      findSource: vi.fn().mockResolvedValue(null),
      loadOpportunity: vi.fn().mockResolvedValue(opportunity),
      persist: vi.fn().mockResolvedValue({ opportunityId: "opportunity-1", changeType: "unchanged" }),
      recordMissed: vi.fn().mockResolvedValue("missed-2"),
      createReview: vi.fn().mockResolvedValue("review-2"),
    };
    expect((await reportMissedOpportunity({ url: opportunity.canonicalUrl!, discoveredVia: "newsletter" }, deps)).alreadyKnown).toBe(true);
  });
});
