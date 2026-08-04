import { describe, expect, it } from "vitest";
import type { OpportunityInput } from "@/lib/domain";
import {
  hasBiomedicalComputingSignal,
  keywordsForGroups,
  matchesDiscoveryGroups,
} from "@/lib/normalization/keywords";
import { matchesKeywords } from "@/lib/normalization";

function opportunity(position: string, description: string): OpportunityInput {
  return {
    company: "Official Program",
    position,
    description,
    sourceName: "Official Program",
    sourceType: "custom-html",
    sourceUrl: "https://example.edu/programs",
    applyUrl: "https://example.edu/programs/apply",
  };
}

describe("grouped discovery keywords", () => {
  it.each([
    ["scientific software", opportunity("Research Software Engineering Intern", "Build scientific computing tools for physics researchers."), ["software"]],
    ["computational oncology", opportunity("Summer Undergraduate Research Program", "Develop predictive models from cancer genomics and clinical data."), ["biomedical"]],
    ["REU", opportunity("Research Experiences for Undergraduates", "An NSF-funded machine learning research program."), ["programs"]],
    ["travel grant", opportunity("Student Travel Grant", "Funding for an undergraduate to attend a computer science conference."), ["programs"]],
    ["poster competition", opportunity("Undergraduate Student Poster Competition", "Present a data science project at the annual conference."), ["programs"]],
  ] as const)("discovers a %s opportunity", (_label, item, groups) => {
    expect(matchesDiscoveryGroups(item, groups)).toBe(true);
  });

  it("does not treat generic wet-lab cancer work as computational biomedical work", () => {
    const item = opportunity(
      "Cancer Biology Summer Research Assistant",
      "Perform cell culture, pipetting, tissue staining, mouse handling, and bench experiments in an oncology laboratory.",
    );

    expect(hasBiomedicalComputingSignal(`${item.position} ${item.description}`)).toBe(false);
    expect(matchesDiscoveryGroups(item, ["biomedical"])).toBe(false);
  });

  it("returns compatible opportunity and subject keyword arrays", () => {
    const grouped = keywordsForGroups(["software", "ai-data"]);

    expect(grouped.opportunityKeywords).toContain("internship");
    expect(grouped.subjectKeywords).toContain("scientific software");
    expect(grouped.subjectKeywords).toContain("computer vision");
  });

  it("rejects a senior ATS role whose boilerplate only mentions internships", () => {
    const item = opportunity(
      "Director, Clinical Pharmacology",
      "Lead clinical strategy and machine learning partnerships. Our company also supports an internship program and student events.",
    );
    expect(matchesKeywords(item)).toBe(false);
  });

  it("does not treat a full-time research engineer title as a student opportunity", () => {
    const item = opportunity(
      "AI Research Engineer",
      "Build production machine learning systems. The company also hosts undergraduate internships.",
    );

    expect(matchesDiscoveryGroups(item, ["software", "ai-data"])).toBe(false);
  });
});
