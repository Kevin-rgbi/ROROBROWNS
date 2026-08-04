import { load } from "cheerio";
import type { MonitoredSource, OpportunityInput } from "@/lib/domain";
import { cleanText } from "@/lib/normalization/parsers";
import { chooseApplicationLink, type ApplicationLinkCandidate } from "@/lib/sources/application-links";
import { fetchWithPolicy } from "@/lib/sources/fetch";

const FALLBACK_PROGRAM_PATHS = [
  "/mission-concept-academy",
  "/proposal-writing-academy",
  "/lucy-internship",
  "/mentor-internship",
  "/lucy-ambassador-program",
];

const PROGRAM_PATH_SIGNAL = /\b(academy|internship|ambassador|scholarship|fellowship|competition|accelerator|program)\b/i;
const EXCLUDED_PATHS = new Set(["/", "/our-programs", "/faq", "/nasa-application", "/review-panels", "/testimonials"]);

export function isLspaceProgramCatalog(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.hostname === "www.lspace.asu.edu" && parsed.pathname.replace(/\/$/, "") === "/our-programs";
  } catch {
    return false;
  }
}

export function extractLspaceProgramUrls(html: string, catalogUrl: string) {
  const $ = load(html);
  const urls = new Set<string>();
  $("a[href]").each((_, element) => {
    const href = $(element).attr("href")?.trim();
    if (!href || href.startsWith("#")) return;
    try {
      const parsed = new URL(href, catalogUrl);
      const path = parsed.pathname.replace(/\/$/, "") || "/";
      if (parsed.hostname !== "www.lspace.asu.edu" || EXCLUDED_PATHS.has(path) || !PROGRAM_PATH_SIGNAL.test(path.replaceAll("-", " "))) return;
      parsed.hash = "";
      parsed.search = "";
      urls.add(parsed.toString());
    } catch {
      // Ignore malformed links in third-party page-builder markup.
    }
  });
  return [...urls].slice(0, 12);
}

export function parseLspaceProgramPage(html: string, pageUrl: string, source: MonitoredSource): OpportunityInput | null {
  const $ = load(html);
  const title = cleanText($("meta[property='og:title']").attr("content") ?? $("title").text())
    .replace(/\s*\|\s*(?:L'SPACE|NASA L'SPACE).*$/i, "")
    .trim();
  if (!title || title.length > 300) return null;

  $("script, style, noscript, svg, nav, header, footer").remove();
  const contentRoot = $("main, #PAGES_CONTAINER, [role='main']").first();
  const description = cleanText(contentRoot.length ? contentRoot.text() : $("body").text()).slice(0, 120_000);
  const candidates = $("a[href]").toArray().flatMap<ApplicationLinkCandidate>((element) => {
    const anchor = $(element);
    const href = anchor.attr("href")?.trim();
    if (!href || href.startsWith("#")) return [];
    try {
      return [{ url: new URL(href, pageUrl).toString(), label: cleanText(anchor.text()) }];
    } catch {
      return [];
    }
  });
  const application = chooseApplicationLink(candidates)?.candidate;
  const parsedPageUrl = new URL(pageUrl);

  return {
    externalId: `lspace-${parsedPageUrl.pathname.replace(/^\/+/, "")}`,
    company: source.company,
    position: title,
    description,
    location: /\b(virtual|online)\b/i.test(description) ? "Virtual · United States" : "United States",
    employmentType: /\bintern(ship)?\b/i.test(title) ? "Internship" : "Student program",
    opportunityType: /\bintern(ship)?\b/i.test(title) ? "Internship" : "University Program",
    sourceName: source.name,
    sourceType: "custom-html",
    sourceUrl: source.sourceUrl,
    applyUrl: application?.url ?? pageUrl,
    canonicalUrl: pageUrl,
  };
}

export async function fetchLspacePrograms(source: MonitoredSource) {
  const catalogResponse = await fetchWithPolicy(source.sourceUrl, { headers: { Accept: "text/html" } });
  const catalogHtml = await catalogResponse.text();
  const discoveredUrls = extractLspaceProgramUrls(catalogHtml, source.sourceUrl);
  const urls = discoveredUrls.length
    ? discoveredUrls
    : FALLBACK_PROGRAM_PATHS.map((path) => new URL(path, source.sourceUrl).toString());
  const rows: OpportunityInput[] = [];

  for (const url of urls) {
    const response = await fetchWithPolicy(url, { headers: { Accept: "text/html" } });
    const row = parseLspaceProgramPage(await response.text(), url, source);
    if (row) rows.push(row);
  }
  return rows;
}
