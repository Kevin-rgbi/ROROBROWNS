import { parsePublicUrl } from "@/lib/security/url";
import type { DiscoveryQuerySeed } from "@/lib/search/queries";
import { fetchOfficialProgramPages } from "@/lib/sources/program-page";
import type { SourceAdapter } from "@/lib/sources/types";

export type SearchCandidateDecision = {
  decision: "accept" | "review" | "reject";
  reason: string;
};

export type SearchCandidate = {
  title: string;
  url: string;
  query: string;
};

export type SearchProviderConfig = {
  provider?: "disabled" | "brave";
  apiKey?: string;
};

function domainAllowed(host: string, allowedDomains: string[]) {
  const value = host.toLowerCase();
  return allowedDomains.some((domain) => value === domain.toLowerCase() || value.endsWith(`.${domain.toLowerCase()}`));
}

export function validateSearchCandidate(value: string, query: Pick<DiscoveryQuerySeed, "allowedDomains">): SearchCandidateDecision {
  let url: URL;
  try {
    url = parsePublicUrl(value);
  } catch {
    return { decision: "reject", reason: "The search result URL is not a safe public HTTP(S) URL." };
  }
  if (!query.allowedDomains.length) return { decision: "review", reason: "The result domain is not yet approved in the source registry." };
  if (!domainAllowed(url.hostname, query.allowedDomains)) return { decision: "review", reason: "The result is outside this query's approved official domains." };
  return { decision: "accept", reason: "The result is on an approved official domain." };
}

export async function searchOfficialPages(
  query: DiscoveryQuerySeed,
  config: SearchProviderConfig = {},
  fetcher: typeof fetch = fetch,
): Promise<SearchCandidate[]> {
  const provider = config.provider ?? (process.env.SEARCH_PROVIDER === "brave" ? "brave" : "disabled");
  const apiKey = config.apiKey ?? process.env.BRAVE_SEARCH_API_KEY;
  if (provider !== "brave" || !apiKey) return [];

  const endpoint = new URL("https://api.search.brave.com/res/v1/web/search");
  endpoint.searchParams.set("q", query.query);
  endpoint.searchParams.set("count", "10");
  endpoint.searchParams.set("safesearch", "moderate");
  const response = await fetcher(endpoint, {
    headers: {
      Accept: "application/json",
      "X-Subscription-Token": apiKey,
      "User-Agent": "OpportunityMonitor/1.0",
    },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Brave Search returned HTTP ${response.status}`);
  const payload = await response.json() as { web?: { results?: Array<{ title?: unknown; url?: unknown }> } };
  const candidates = new Map<string, SearchCandidate>();
  for (const result of payload.web?.results?.slice(0, 10) ?? []) {
    if (typeof result.url !== "string" || typeof result.title !== "string") continue;
    if (validateSearchCandidate(result.url, query).decision !== "accept") continue;
    const url = parsePublicUrl(result.url);
    url.hash = "";
    candidates.set(url.toString(), { title: result.title.trim().slice(0, 300), url: url.toString(), query: query.query });
  }
  return [...candidates.values()];
}

export const searchQueryAdapter: SourceAdapter = {
  async fetch(source) {
    const queryText = typeof source.metadata?.query === "string" ? source.metadata.query : source.boardToken;
    if (!queryText) return [];
    const query: DiscoveryQuerySeed = {
      stableKey: source.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      query: queryText,
      allowedDomains: source.allowedDomains ?? [],
      enabled: source.enabled,
      refreshIntervalHours: source.refreshIntervalHours ?? 168,
      priority: source.priority,
    };
    const candidates = await searchOfficialPages(query);
    const rows = await fetchOfficialProgramPages(candidates.map((candidate) => candidate.url), source);
    return rows.map((row) => ({
      ...row,
      sourceKind: "search_query" as const,
      initialDiscoveryChannel: "search_engine" as const,
      discoveryQuery: query.query,
    }));
  },
};
