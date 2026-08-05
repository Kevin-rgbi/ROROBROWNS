import { load } from "cheerio";
import type { MonitoredSource } from "@/lib/domain";
import { fetchWithPolicy } from "@/lib/sources/fetch";
import { fetchOfficialProgramPages } from "@/lib/sources/program-page";
import type { SourceAdapter } from "@/lib/sources/types";
import { isUrlAllowedByRobots } from "@/lib/sources/robots";

function matches(value: string, pattern: string) {
  try {
    return new RegExp(pattern, "i").test(value);
  } catch {
    return value.toLowerCase().includes(pattern.toLowerCase());
  }
}

export function parseSitemap(xml: string, source: MonitoredSource): string[] {
  const $ = load(xml, { xmlMode: true });
  const baseHost = new URL(source.sourceUrl).hostname.toLowerCase();
  const allowedDomains = new Set((source.allowedDomains?.length ? source.allowedDomains : [baseHost]).map((value) => value.toLowerCase()));
  const urls = new Set<string>();
  $("url > loc, sitemap > loc").each((_, element) => {
    let url: URL;
    try {
      url = new URL($(element).text().trim(), source.sourceUrl);
    } catch {
      return;
    }
    if (!["http:", "https:"].includes(url.protocol) || !allowedDomains.has(url.hostname.toLowerCase())) return;
    const value = url.toString();
    if (source.excludePatterns?.some((pattern) => matches(value, pattern))) return;
    if (source.includePatterns?.length && !source.includePatterns.some((pattern) => matches(value, pattern))) return;
    url.hash = "";
    urls.add(url.toString());
  });
  return [...urls].slice(0, source.detailPageLimit ?? 20);
}

export const sitemapAdapter: SourceAdapter = {
  async fetch(source) {
    if (!(await isUrlAllowedByRobots(source.sourceUrl))) return [];
    const response = await fetchWithPolicy(source.sourceUrl, { headers: { Accept: "application/xml, text/xml" } });
    return fetchOfficialProgramPages(parseSitemap(await response.text(), source), source);
  },
};
