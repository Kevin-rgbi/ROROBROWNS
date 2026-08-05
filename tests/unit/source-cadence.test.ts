import { describe, expect, it } from "vitest";
import type { MonitoredSource } from "@/lib/domain";
import { isSourceDue, selectDueSources } from "@/lib/sources/cadence";

const now = new Date("2026-08-04T12:00:00.000Z");
const source = (overrides: Partial<MonitoredSource> = {}): MonitoredSource => ({
  id: "source-1",
  name: "Weekly programs",
  company: "Example",
  sourceType: "custom-html",
  sourceKind: "program_page",
  sourceUrl: "https://example.edu/programs",
  boardToken: null,
  enabled: true,
  priority: 1,
  refreshIntervalHours: 168,
  lastCheckedAt: new Date("2026-07-29T12:00:00.000Z"),
  lastSuccessfulAt: new Date("2026-07-29T12:00:00.000Z"),
  failureCount: 0,
  createdAt: now,
  updatedAt: now,
  ...overrides,
});

describe("source refresh cadence", () => {
  it("does not select a weekly source after only six days", () => {
    expect(isSourceDue(source(), now)).toBe(false);
  });

  it("selects never-run and elapsed sources", () => {
    expect(isSourceDue(source({ lastCheckedAt: null, lastSuccessfulAt: null }), now)).toBe(true);
    expect(isSourceDue(source({ lastCheckedAt: new Date("2026-07-28T11:59:00Z") }), now)).toBe(true);
  });

  it("manual refresh includes every enabled source", () => {
    const weekly = source();
    expect(selectDueSources([weekly], "manual", now)).toEqual([weekly]);
    expect(selectDueSources([source({ enabled: false })], "manual", now)).toEqual([]);
  });
});
