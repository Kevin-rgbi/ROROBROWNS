import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  requireApiAdmin: vi.fn().mockResolvedValue({ error: Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 }) }),
  parseBody: vi.fn(),
  internalError: vi.fn(),
}));

describe("report missed opportunity route", () => {
  it("requires administrator authentication", async () => {
    const { POST } = await import("@/app/api/opportunities/report-missed/route");
    const response = await POST(new Request("http://localhost/api/opportunities/report-missed", { method: "POST" }));
    expect(response).toBeDefined();
    expect(response!.status).toBe(401);
  });
});
