import { describe, expect, it, vi } from "vitest";
import { handleScheduledRefresh, isScheduledRefreshWindow } from "@/lib/refresh/schedule";

describe("4 AM America/New_York refresh scheduling", () => {
  it("accepts 08:00 UTC during daylight time and rejects the standard-time candidate", () => {
    expect(isScheduledRefreshWindow(new Date("2026-07-15T08:00:00.000Z"))).toBe(true);
    expect(isScheduledRefreshWindow(new Date("2026-07-15T09:00:00.000Z"))).toBe(false);
  });

  it("accepts 09:00 UTC during standard time and rejects the daylight-time candidate", () => {
    expect(isScheduledRefreshWindow(new Date("2026-01-15T09:00:00.000Z"))).toBe(true);
    expect(isScheduledRefreshWindow(new Date("2026-01-15T08:00:00.000Z"))).toBe(false);
  });

  it("authenticates before checking the time window", async () => {
    const run = vi.fn();
    const response = await handleScheduledRefresh(
      new Request("https://example.com/api/cron/refresh"),
      new Date("2026-07-15T09:00:00.000Z"),
      { authorize: () => false, run },
    );

    expect(response.status).toBe(401);
    expect(run).not.toHaveBeenCalled();
  });

  it("returns a successful no-op outside the local 4 AM window", async () => {
    const run = vi.fn();
    const response = await handleScheduledRefresh(
      new Request("https://example.com/api/cron/refresh", { headers: { authorization: "Bearer test" } }),
      new Date("2026-07-15T09:00:00.000Z"),
      { authorize: () => true, run },
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true, skipped: true, reason: "Outside 4 AM America/New_York window" });
    expect(run).not.toHaveBeenCalled();
  });

  it("runs the cron refresh inside the local 4 AM window", async () => {
    const run = vi.fn().mockResolvedValue({ runId: "run-1", status: "completed" });
    const response = await handleScheduledRefresh(
      new Request("https://example.com/api/cron/refresh", { headers: { authorization: "Bearer test" } }),
      new Date("2026-07-15T08:12:00.000Z"),
      { authorize: () => true, run },
    );

    expect(response.status).toBe(200);
    expect(run).toHaveBeenCalledWith("cron");
  });
});
