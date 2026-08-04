import { describe, expect, it } from "vitest";
import { sanitizeDatePosted } from "@/lib/refresh/date-hygiene";

describe("refresh date hygiene", () => {
  const discoveredAt = new Date("2026-06-30T12:00:00Z");
  const now = new Date("2026-07-20T12:00:00Z");

  it("drops posting dates after discovery", () => {
    expect(sanitizeDatePosted(new Date("2026-07-09T12:00:00Z"), discoveredAt, now)).toBeNull();
  });

  it("drops stale ATS timestamps that are likely board creation dates", () => {
    expect(sanitizeDatePosted(new Date("2021-01-01T12:00:00Z"), discoveredAt, now)).toBeNull();
  });

  it("keeps plausible recent posting dates", () => {
    expect(sanitizeDatePosted(new Date("2026-06-20T12:00:00Z"), discoveredAt, now)?.toISOString()).toBe("2026-06-20T12:00:00.000Z");
  });
});
