import { load } from "cheerio";
import type { MonitoredSource } from "@/lib/domain";
import { cleanText } from "@/lib/normalization/parsers";
import { fetchWithPolicy } from "@/lib/sources/fetch";
import { fetchOfficialProgramPages } from "@/lib/sources/program-page";
import type { SourceAdapter } from "@/lib/sources/types";
import { isUrlAllowedByRobots } from "@/lib/sources/robots";

export type FeedCandidate = {
  title: string;
  url: string;
  publishedAt: Date | null;
};

function allowedUrl(value: string, source: MonitoredSource) {
  try {
    const url = new URL(value, source.sourceUrl);
    const allowed = source.allowedDomains?.length ? source.allowedDomains : [new URL(source.sourceUrl).hostname];
    if (!["http:", "https:"].includes(url.protocol) || !allowed.some((domain) => domain.toLowerCase() === url.hostname.toLowerCase())) return null;
    const probe = url.toString();
    if (source.excludePatterns?.some((pattern) => probe.toLowerCase().includes(pattern.toLowerCase()))) return null;
    if (source.includePatterns?.length && !source.includePatterns.some((pattern) => probe.toLowerCase().includes(pattern.toLowerCase()))) return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function parsedDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseFeed(xml: string, source: MonitoredSource): FeedCandidate[] {
  const $ = load(xml, { xmlMode: true });
  const candidates: FeedCandidate[] = [];
  $("entry, item").each((_, element) => {
    const node = $(element);
    const title = cleanText(node.children("title").first().text());
    const rawUrl = node.children("link").first().attr("href") || node.children("link").first().text() || node.children("guid").first().text();
    const url = allowedUrl(rawUrl, source);
    if (!title || !url) return;
    const published = node.children("published, updated, pubDate, date").first().text();
    candidates.push({ title, url, publishedAt: parsedDate(published) });
  });
  return candidates.slice(0, source.detailPageLimit ?? 20);
}

export const feedAdapter: SourceAdapter = {
  async fetch(source) {
    if (!(await isUrlAllowedByRobots(source.sourceUrl))) return [];
    const response = await fetchWithPolicy(source.sourceUrl, { headers: { Accept: "application/atom+xml, application/rss+xml, application/xml, text/xml" } });
    const candidates = parseFeed(await response.text(), source);
    return fetchOfficialProgramPages(candidates.map((candidate) => candidate.url), source);
  },
};
