import { describe, expect, it } from "vitest";
import {
  selectNotificationOpportunities,
  selectNotificationOpportunitiesWithHistory,
  type NotificationOpportunityCandidate,
} from "@/lib/notifications/selection";

const now = new Date("2026-08-03T08:00:00.000Z");

function candidate(overrides: Partial<NotificationOpportunityCandidate> = {}): NotificationOpportunityCandidate {
  return {
    company: "Official Program",
    position: "Software Engineering Intern",
    applyUrl: "https://example.edu/apply",
    matchScore: 85,
    scoreReasons: [{ code: "technical-alignment", label: "Strong software fit", points: 10 }],
    missingInformation: [],
    deadline: null,
    changeType: "new",
    rollingOrEarlyClose: false,
    underclassProgram: false,
    exceptionalRelevant: false,
    finalClassification: "APPLY NOW",
    dateDiscovered: new Date("2026-08-03T07:00:00.000Z"),
    ...overrides,
  };
}

describe("nightly notification selection", () => {
  it("includes score-85 events and excludes unchanged or weak filler", () => {
    const selected = selectNotificationOpportunities([
      candidate(),
      candidate({ position: "Unchanged", matchScore: 99, changeType: "unchanged" }),
      candidate({ position: "Weak filler", matchScore: 74 }),
    ], now);

    expect(selected.map((item) => item.position)).toEqual(["Software Engineering Intern"]);
  });

  it.each([
    ["urgent deadline", { deadline: new Date("2026-08-10T08:00:00.000Z") }],
    ["rolling application", { rollingOrEarlyClose: true }],
    ["underclass program", { underclassProgram: true }],
    ["exceptional computational match", { exceptionalRelevant: true }],
  ] as const)("includes a score-75 %s", (_label, overrides) => {
    expect(selectNotificationOpportunities([candidate({ matchScore: 75, ...overrides })], now)).toHaveLength(1);
  });

  it("includes reopened opportunities and excludes rejected classifications", () => {
    const selected = selectNotificationOpportunities([
      candidate({ position: "Reopened", changeType: "reopened" }),
      candidate({ position: "Rejected", matchScore: 100, finalClassification: "REJECT" }),
    ], now);

    expect(selected.map((item) => item.position)).toEqual(["Reopened"]);
  });

  it("orders by score, deadline urgency, and freshness and caps the digest at ten", () => {
    const items = Array.from({ length: 12 }, (_, index) => candidate({
      position: `Role ${index}`,
      matchScore: index < 3 ? 90 : 85,
      deadline: index === 1 ? new Date("2026-08-05T08:00:00.000Z") : index === 2 ? new Date("2026-08-08T08:00:00.000Z") : null,
      dateDiscovered: new Date(now.getTime() - index * 60_000),
    }));

    const selected = selectNotificationOpportunities(items, now);
    expect(selected).toHaveLength(10);
    expect(selected.slice(0, 3).map((item) => item.position)).toEqual(["Role 1", "Role 2", "Role 0"]);
  });

  it("suppresses a multi-source rediscovery already present in notification history", () => {
    const item = candidate({ opportunityId: "opportunity-1", subtype: "fellowship", category: "research" });
    const selected = selectNotificationOpportunitiesWithHistory([item], new Set([item.opportunityId!]));
    expect(selected).toEqual([]);
  });
});
