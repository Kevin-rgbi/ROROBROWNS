export type DiscoveryQuerySeed = {
  stableKey: string;
  query: string;
  allowedDomains: string[];
  enabled: boolean;
  refreshIntervalHours: number;
  priority: number;
  searchProfileId?: string | null;
};

const seed = (stableKey: string, query: string, priority: number, allowedDomains: string[] = []): DiscoveryQuerySeed => ({
  stableKey,
  query,
  allowedDomains,
  enabled: false,
  refreshIntervalHours: 168,
  priority,
});

export const DEFAULT_DISCOVERY_QUERIES: DiscoveryQuerySeed[] = [
  seed("ai-healthcare-fellowships", '"applications open" fellowship AI healthcare student', 100),
  seed("innovation-expression-interest", '"expression of interest" innovation fellowship', 99),
  seed("undergraduate-healthcare-innovation", '"undergraduate" healthcare innovation program apply', 98),
  seed("cs-undergraduate-research", '"computer science" undergraduate research fellowship applications', 97),
  seed("biomedical-innovation-fellowship", '"biomedical innovation" fellowship application', 96),
  seed("clinical-innovation-program", '"clinical innovation" program applications', 95),
  seed("cancer-undergraduate-research", '"cancer research" undergraduate program apply', 94),
  seed("student-founder-accelerator", '"startup accelerator" student founders apply', 93),
  seed("undergraduate-founder-fellowship", '"founder fellowship" undergraduate', 92),
  seed("healthcare-ai-accelerator", '"AI accelerator" healthcare applications', 91),
  seed("nasa-student-programs", 'site:nasa.gov "student program" applications', 90, ["nasa.gov"]),
  seed("nih-undergraduate-research", "site:nih.gov undergraduate research application", 89, ["nih.gov"]),
  seed("nsf-undergraduate-cs", "site:nsf.gov undergraduate fellowship computer science", 88, ["nsf.gov"]),
  seed("new-york-student-startups", '"New York" student startup competition applications', 87),
  seed("university-innovation-programs", '"university innovation program" applications open', 86),
];

export function discoveryQueryAsSource(query: DiscoveryQueryRecord): MonitoredSource {
  return {
    id: query.id,
    name: `Controlled search: ${query.stableKey}`,
    company: "Controlled official search",
    organization: "Controlled official search",
    sourceType: "custom-html",
    sourceKind: "search_query",
    sourceUrl: "https://search.brave.com/search",
    boardToken: query.query,
    parser: "brave",
    categoryHints: [],
    keywordHints: [],
    allowedDomains: query.allowedDomains,
    includePatterns: [],
    excludePatterns: [],
    crawlDepth: 0,
    detailPageLimit: 10,
    refreshIntervalHours: query.refreshIntervalHours,
    metadata: { stableKey: query.stableKey, query: query.query },
    enabled: query.enabled,
    priority: query.priority,
    lastCheckedAt: query.lastRunAt,
    lastSuccessfulAt: query.lastSuccessfulAt,
    failureCount: 0,
    createdAt: query.createdAt,
    updatedAt: query.updatedAt,
  };
}
import type { MonitoredSource } from "@/lib/domain";
import type { DiscoveryQueryRecord } from "@/lib/db/schema";
