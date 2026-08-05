import { describe, expect, it } from "vitest";
import { createNotificationFingerprint, notificationReason } from "@/lib/notifications/fingerprint";
import type { NotificationOpportunityCandidate } from "@/lib/notifications/selection";

const candidate = (overrides: Partial<NotificationOpportunityCandidate> = {}): NotificationOpportunityCandidate => ({
  opportunityId: "opportunity-1",
  contentHash: "content-1",
  company: "Example University",
  position: "Student Fellowship",
  category: "research",
  subtype: "fellowship",
  applyUrl: "https://example.edu/apply?utm_source=feed",
  matchScore: 90,
  scoreReasons: [],
  missingInformation: [],
  deadline: null,
  priorityDeadline: null,
  programApplicationState: "open",
  changeType: "new",
  rollingOrEarlyClose: false,
  underclassProgram: true,
  exceptionalRelevant: true,
  finalClassification: "APPLY NOW",
  dateDiscovered: new Date("2026-08-04"),
  ...overrides,
});

describe("program notification fingerprints", () => {
  it("assigns category-specific reasons", () => {
    expect(notificationReason(candidate())).toBe("new_high_match_fellowship");
    expect(notificationReason(candidate({ subtype: "scholarship", category: "funding" }))).toBe("new_high_match_scholarship");
    expect(notificationReason(candidate({ changeType: "reopened" }))).toBe("program_reopened");
  });

  it("deduplicates the same opportunity rediscovered through another URL", () => {
    const reason = notificationReason(candidate());
    expect(createNotificationFingerprint(candidate(), reason)).toBe(createNotificationFingerprint(candidate({
      applyUrl: "https://example.edu/apply?utm_source=search",
      contentHash: "new-parser-formatting",
    }), reason));
  });
});
