import { beforeEach, describe, expect, it, vi } from "vitest";
import greenhouseFixture from "@/tests/fixtures/greenhouse.json";
import leverFixture from "@/tests/fixtures/lever.json";
import ashbyFixture from "@/tests/fixtures/ashby.json";

vi.mock("@/lib/sources/fetch", () => ({ fetchJson: vi.fn() }));

import { fetchJson } from "@/lib/sources/fetch";
import { greenhouseAdapter } from "@/lib/sources/greenhouse";
import { leverAdapter } from "@/lib/sources/lever";
import { ashbyAdapter } from "@/lib/sources/ashby";
import type { MonitoredSource, SourceType } from "@/lib/domain";

function source(sourceType: SourceType): MonitoredSource {
  return { id: "fixture", name: "Fixture source", company: "Acme", sourceType, sourceUrl: "https://example.com/careers", boardToken: "acme", enabled: true, priority: 0, lastCheckedAt: null, lastSuccessfulAt: null, failureCount: 0, createdAt: new Date(), updatedAt: new Date() };
}

describe("ATS source adapters", () => {
  beforeEach(() => vi.mocked(fetchJson).mockReset());
  it("maps a Greenhouse fixture without treating updated_at as Date Posted", async () => { vi.mocked(fetchJson).mockResolvedValue(greenhouseFixture); const [item] = await greenhouseAdapter.fetch(source("greenhouse")); expect(item.position).toBe("Software Engineering Intern"); expect(item.location).toBe("New York, NY"); expect(item.datePosted).toBeNull(); });
  it("maps a Lever fixture", async () => { vi.mocked(fetchJson).mockResolvedValue(leverFixture); const [item] = await leverAdapter.fetch(source("lever")); expect(item.externalId).toBe("lever-1"); expect(item.applyUrl).toContain("/apply"); });
  it("maps an Ashby fixture", async () => { vi.mocked(fetchJson).mockResolvedValue(ashbyFixture); const [item] = await ashbyAdapter.fetch(source("ashby")); expect(item.opportunityType).toBeUndefined(); expect(item.position).toContain("Biomedical"); });
});
