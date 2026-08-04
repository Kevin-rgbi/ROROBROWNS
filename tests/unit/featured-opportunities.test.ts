import { describe, expect, it } from "vitest";
import { FEATURED_OPPORTUNITIES, getFeaturedOpportunities } from "@/lib/featured-opportunities";

describe("featured opportunity launchpad", () => {
  it("features three distinct programs instead of an L'SPACE-only promotion", () => {
    expect(FEATURED_OPPORTUNITIES).toHaveLength(3);
    expect(new Set(FEATURED_OPPORTUNITIES.map(({ id }) => id)).size).toBe(3);
    expect(FEATURED_OPPORTUNITIES.map(({ name }) => name)).toEqual([
      "L’SPACE Program Applications",
      "NVIDIA Ignite",
      "Google STEP",
    ]);
  });

  it("keeps live and future-cycle statuses explicit", () => {
    const beforeDeadline = getFeaturedOpportunities(new Date("2026-08-02T16:00:00-04:00"));

    expect(beforeDeadline.find(({ id }) => id === "lspace")?.status).toBe("Applications open");
    expect(beforeDeadline.filter(({ status }) => status === "Coming soon")).toHaveLength(2);
  });

  it("retires L'SPACE from the launchpad after its August 2 deadline", () => {
    const afterDeadline = getFeaturedOpportunities(new Date("2026-08-03T09:00:00-04:00"));

    expect(afterDeadline.map(({ id }) => id)).toEqual(["nvidia-ignite", "google-step"]);
    expect(afterDeadline[0]?.name).toBe("NVIDIA Ignite");
  });

  it("honors the official 11:59 PM Pacific deadline instead of expiring early", () => {
    const beforePacificDeadline = getFeaturedOpportunities(new Date("2026-08-03T02:30:00-04:00"));

    expect(beforePacificDeadline.some(({ id }) => id === "lspace")).toBe(true);
  });

  it("links only to official HTTPS program or careers pages", () => {
    const allowedHosts = new Set([
      "lspace-applications.asu.edu",
      "www.lspace.asu.edu",
      "www.nvidia.com",
      "jobs.nvidia.com",
      "www.google.com",
    ]);

    for (const opportunity of FEATURED_OPPORTUNITIES) {
      for (const action of [opportunity.primaryAction, opportunity.secondaryAction]) {
        const url = new URL(action.href);
        expect(url.protocol).toBe("https:");
        expect(allowedHosts.has(url.hostname)).toBe(true);
      }
    }
  });
});
