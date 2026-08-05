import { describe, expect, it } from "vitest";
import { createProgramFamilyKey, createProgramIdentityKey } from "@/lib/programs/identity";

describe("program identity", () => {
  const overview = {
    company: "Example University",
    position: "Student Venture Fellowship — 2027 Cohort",
    category: "entrepreneurship" as const,
    location: "New York, NY",
    cohortYear: 2027,
  };

  it("consolidates overview and application pages for one cohort", () => {
    const application = { ...overview, position: "Apply: Student Venture Fellowship 2027" };
    expect(createProgramIdentityKey(overview)).toBe(createProgramIdentityKey(application));
  });

  it("keeps the family stable but distinguishes reopened cohorts", () => {
    const next = { ...overview, position: "Student Venture Fellowship — 2028 Cohort", cohortYear: 2028 };
    expect(createProgramFamilyKey(overview)).toBe(createProgramFamilyKey(next));
    expect(createProgramIdentityKey(overview)).not.toBe(createProgramIdentityKey(next));
  });
});
