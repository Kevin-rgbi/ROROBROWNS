import { describe, expect, it } from "vitest";
import { isOpportunityCurrentlyActive } from "@/lib/opportunity-activity";

describe("opportunity activity", () => {
  it("retires a scraped page when its public text says applications are closed", () => {
    expect(isOpportunityCurrentlyActive({
      position: "Mission Concept Academy (MCA)",
      description: "Applications for Fall 2026 are now CLOSED. Thank you!",
      deadline: null,
    }, new Date("2026-08-03T09:00:00-04:00"))).toBe(false);
  });

  it("retires closed applications when page-builder markup joins adjacent labels", () => {
    expect(isOpportunityCurrentlyActive({
      position: "NPWEE (NASA Proposal Writing and Evaluation Experience)",
      description: "Student ApplicationApplications for Fall 2026 are now CLOSED. Thank you!",
      deadline: null,
    }, new Date("2026-08-03T09:00:00-04:00"))).toBe(false);
  });

  it("keeps a date-only deadline open through that calendar day", () => {
    const item = {
      position: "L’SPACE Program Application - Fall 2026",
      description: "Deadline to apply: 8/2/26, by 11:59 PM PT",
      deadline: new Date("2026-08-02T00:00:00.000Z"),
    };

    expect(isOpportunityCurrentlyActive(item, new Date("2026-08-02T20:00:00-04:00"))).toBe(true);
    expect(isOpportunityCurrentlyActive(item, new Date("2026-08-03T09:00:00-04:00"))).toBe(false);
  });

  it("does not retire an undated page that has no closed signal", () => {
    expect(isOpportunityCurrentlyActive({
      position: "Google STEP",
      description: "Applications are expected to open later this year.",
      deadline: null,
    }, new Date("2026-08-03T09:00:00-04:00"))).toBe(true);
  });

  it("retires the title-only L'SPACE Fall 2026 application after its known deadline", () => {
    const application = {
      position: "L'SPACE Program Application - Fall 2026",
      description: "L'SPACE Program Application - Fall 2026",
      deadline: null,
    };

    expect(isOpportunityCurrentlyActive(application, new Date("2026-08-03T02:30:00-04:00"))).toBe(true);
    expect(isOpportunityCurrentlyActive(application, new Date("2026-08-03T09:00:00-04:00"))).toBe(false);
  });
});
