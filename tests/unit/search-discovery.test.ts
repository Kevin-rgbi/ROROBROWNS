import { describe, expect, it, vi } from "vitest";
import { searchOfficialPages, validateSearchCandidate } from "@/lib/sources/search";
import { DEFAULT_DISCOVERY_QUERIES } from "@/lib/search/queries";

const seed = {
  ...DEFAULT_DISCOVERY_QUERIES[0],
  allowedDomains: ["innovation.mit.edu"],
};

describe("controlled official-page search", () => {
  it("returns only approved official-domain results from Brave", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      web: { results: [
        { title: "MIT Fellowship", url: "https://innovation.mit.edu/fellowship" },
        { title: "Reposted Fellowship", url: "https://random.example/fellowship" },
      ] },
    }), { status: 200, headers: { "content-type": "application/json" } }));
    const candidates = await searchOfficialPages(seed, { provider: "brave", apiKey: "test-key" }, fetcher);
    expect(candidates).toEqual([{
      title: "MIT Fellowship",
      url: "https://innovation.mit.edu/fellowship",
      query: seed.query,
    }]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("sends unknown domains to review rather than treating them as authoritative", () => {
    expect(validateSearchCandidate("https://unknown.example/program", seed).decision).toBe("review");
    expect(validateSearchCandidate("http://127.0.0.1/program", seed).decision).toBe("reject");
  });

  it("skips cleanly when search is disabled or has no key", async () => {
    const fetcher = vi.fn();
    expect(await searchOfficialPages(seed, { provider: "disabled" }, fetcher)).toEqual([]);
    expect(await searchOfficialPages(seed, { provider: "brave" }, fetcher)).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
