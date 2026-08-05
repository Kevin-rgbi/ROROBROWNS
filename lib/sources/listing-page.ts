import { load } from "cheerio";
import type { MonitoredSource } from "@/lib/domain";
import { cleanText } from "@/lib/normalization/parsers";
import type { OfficialProgramCandidate } from "@/lib/sources/official-html";
import { fetchWithPolicy } from "@/lib/sources/fetch";
import { parseProgramPageWithFallback } from "@/lib/sources/program-page";
import type { SourceAdapter } from "@/lib/sources/types";
import { isUrlAllowedByRobots } from "@/lib/sources/robots";

const NAVIGATION = /\b(about|accessibility|alumni|calendar|contact|cookie|donate|facebook|instagram|legal|linkedin|news|privacy|terms|twitter|x\.com|faq|staff|faculty|home)\b/i;
const SIGNAL = /\b(application|apply|accelerator|challenge|competition|conference|fellowship|founder|funding|grant|hackathon|internship|leadership|opportunit|program|research|scholarship|showcase|student|venture)\b/i;

function patternMatches(value: string, patterns: string[] | undefined) {
  return patterns?.some((pattern) => {
    try {
      return new RegExp(pattern, "i").test(value);
    } catch {
      return value.toLowerCase().includes(pattern.toLowerCase());
    }
  }) ?? false;
}

export function extractListingCandidates(html: string, source: MonitoredSource): OfficialProgramCandidate[] {
  const $ = load(html);
  const sourceUrl = new URL(source.sourceUrl);
  const allowedDomains = new Set((source.allowedDomains?.length ? source.allowedDomains : [sourceUrl.hostname]).map((domain) => domain.toLowerCase()));
  const candidates = new Map<string, OfficialProgramCandidate>();

  $("main a[href], article a[href], [role='main'] a[href], body > a[href]").each((_, element) => {
    const link = $(element);
    const href = link.attr("href");
    if (!href || href.startsWith("#")) return;
    let url: URL;
    try {
      url = new URL(href, source.sourceUrl);
    } catch {
      return;
    }
    if (!["http:", "https:"].includes(url.protocol) || !allowedDomains.has(url.hostname.toLowerCase())) return;
    url.hash = "";
    const label = cleanText(link.text() || link.attr("aria-label") || "");
    const context = cleanText(link.closest("article, li, .card, .program, .opportunity").text());
    const title = (/^(learn more|details|view|read more|apply(?: now)?)$/i.test(label) ? context : label).slice(0, 300);
    const probe = `${title} ${context} ${url.pathname}`;
    if (!title || NAVIGATION.test(probe)) return;
    if (source.excludePatterns?.length && patternMatches(probe, source.excludePatterns)) return;
    if (source.includePatterns?.length && !patternMatches(probe, source.includePatterns)) return;
    if (!SIGNAL.test(probe) && !source.keywordHints?.some((hint) => probe.toLowerCase().includes(hint.toLowerCase()))) return;
    candidates.set(url.toString(), { title, url: url.toString() });
  });

  return [...candidates.values()].slice(0, source.detailPageLimit ?? 20);
}

export const listingPageAdapter: SourceAdapter = {
  async fetch(source) {
    if (!(await isUrlAllowedByRobots(source.sourceUrl))) return [];
    const response = await fetchWithPolicy(source.sourceUrl, { headers: { Accept: "text/html" } });
    const candidates = extractListingCandidates(await response.text(), source);
    const rows = [];
    for (const candidate of candidates) {
      try {
        if (!(await isUrlAllowedByRobots(candidate.url))) continue;
        const detail = await fetchWithPolicy(candidate.url, { headers: { Accept: "text/html" } });
        const result = await parseProgramPageWithFallback(await detail.text(), candidate.url, source);
        if (result.detection.decision === "accept") rows.push(result.input);
      } catch {
        // A single unavailable detail page does not invalidate the rest of the official listing.
      }
    }
    return rows;
  },
};
