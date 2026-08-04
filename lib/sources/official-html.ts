import { load } from "cheerio";
import type { MonitoredSource, OpportunityInput } from "@/lib/domain";
import {
  cleanText,
  extractEligibilitySummary,
  inferPaid,
  parseDeadline,
} from "@/lib/normalization/parsers";
import { matchesDiscoveryGroups } from "@/lib/normalization/keywords";
import { chooseApplicationLink, type ApplicationLinkCandidate } from "@/lib/sources/application-links";
import type { CuratedSourceDefinition } from "@/lib/sources/registry";

export type OfficialProgramCandidate = {
  title: string;
  url: string;
};

const REJECTED_LINK_PATTERN = /\b(about|alumni|calendar|contact|cookie|donate|facebook|instagram|legal|linkedin|news|privacy|terms|twitter|x\.com)\b/i;
const DISQUALIFIED_TITLE_PATTERN = /\b(graduate students?|postdocs?|postdoctoral|doctoral|ph\.?d|faculty|high school|middle school|alumni|director|manager|senior|staff|principal|frequently asked questions?|faq|tips? to|photos?|menu|blog|newsletter|news)\b/i;
const OPPORTUNITY_TITLE_PATTERN = /\b(intern(?:ship)?|undergraduate(?: research)?|summer (?:undergraduate )?research|research experiences? for undergraduates|\breu\b|student (?:research|program|competition|grant)|scholarship|fellowship|travel grant|hackathon|challenge|competition|apprentice(?:ship)?|co-?op|program applications?)\b/i;
const OPPORTUNITY_PATH_PATTERN = /\b(intern|undergrad|summer-research|\breu\b|student-program|scholar|fellow|travel-grant|hackathon|competition|application)\b/i;
const CARD_SELECTOR = "article, li, .card, .program, .opportunity, [class*='program'], [class*='opportunity']";

export function isViableOfficialProgramTitle(title: string) {
  const value = cleanText(title);
  return Boolean(value && value.length <= 300 && !DISQUALIFIED_TITLE_PATTERN.test(value));
}

function resolveHttpUrl(value: string | undefined, baseUrl: string) {
  if (!value || value.startsWith("#")) return null;
  try {
    const url = new URL(value, baseUrl);
    return ["http:", "https:"].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

function candidateTitle(label: string, context: string) {
  const value = cleanText(label);
  if (value && !/^(learn more|details|view|read more|apply(?: now)?|register)$/i.test(value)) return value.slice(0, 300);
  return cleanText(context).slice(0, 180);
}

export function extractOfficialProgramCandidates(
  html: string,
  source: MonitoredSource,
  metadata: CuratedSourceDefinition,
) {
  const $ = load(html);
  const sourceOrigin = new URL(source.sourceUrl).origin;
  const byUrl = new Map<string, OfficialProgramCandidate>();

  const inspectLink = (element: Parameters<typeof $>[0], contextText: string) => {
    const link = $(element);
    const url = resolveHttpUrl(link.attr("href"), source.sourceUrl);
    if (!url || url.origin !== sourceOrigin) return;
    const label = cleanText(link.text() || link.attr("aria-label") || "");
    const context = cleanText(contextText);
    if (REJECTED_LINK_PATTERN.test(`${label} ${url.pathname}`)) return;
    const title = candidateTitle(label, context);
    if (!isViableOfficialProgramTitle(title)) return;
    if (!OPPORTUNITY_TITLE_PATTERN.test(title) && !OPPORTUNITY_PATH_PATTERN.test(url.pathname.replaceAll("_", "-"))) return;
    const probe: OpportunityInput = {
      company: source.company,
      position: title,
      description: context,
      sourceName: source.name,
      sourceType: source.sourceType,
      sourceUrl: source.sourceUrl,
      applyUrl: url.toString(),
    };
    if (!matchesDiscoveryGroups(probe, metadata.keywordGroups)) return;
    url.hash = "";
    byUrl.set(url.toString(), { title, url: url.toString() });
  };

  $(CARD_SELECTOR).each((_index, element) => {
    const node = $(element);
    const context = node.text();
    node.find("a[href]").each((_linkIndex, link) => inspectLink(link, context));
  });

  $("main a[href], article a[href], body > a[href]").each((_index, element) => {
    const link = $(element);
    inspectLink(element, link.parent().text() || link.text());
  });

  return [...byUrl.values()].slice(0, metadata.detailPageLimit ?? 20);
}

function applicationCandidates(html: string, detailUrl: string) {
  const $ = load(html);
  return $("a[href]")
    .toArray()
    .flatMap<ApplicationLinkCandidate>((element) => {
      const link = $(element);
      const url = resolveHttpUrl(link.attr("href"), detailUrl);
      if (!url) return [];
      return [{ url: url.toString(), label: cleanText(link.text() || link.attr("aria-label") || "") }];
    });
}

function extractLocation(text: string) {
  const match = text.match(/\b(?:location|based in|program site)\s*[:–—-]\s*([A-Za-z .'-]+,\s*[A-Z]{2})\b/)
    ?? text.match(/\b(?:location|based in|program site)\s*[:–—-]\s*([^.;|]{2,100}?)(?=\s+(?:eligibility|applicants?|undergraduate|the program|deadline|apply)\b|$)/i);
  return match ? cleanText(match[1]) : "Unspecified";
}

export function parseOfficialProgramDetail(html: string, detailUrl: string, source: MonitoredSource): OpportunityInput {
  const $ = load(html);
  $("script, style, nav, footer, noscript").remove();
  const main = $("main, article, [role='main']").first();
  const content = main.length ? main : $("body");
  const position = cleanText(
    content.find("h1").first().text()
      || $("meta[property='og:title']").attr("content")
      || $("title").text()
      || source.name,
  ).slice(0, 300);
  const text = cleanText(content.text());
  const selectedApplication = chooseApplicationLink(applicationCandidates(html, detailUrl));

  return {
    externalId: detailUrl,
    company: source.company,
    position,
    description: content.html() ?? text,
    location: extractLocation(text),
    eligibility: extractEligibilitySummary(text),
    deadline: parseDeadline(text),
    sourceName: source.name,
    sourceType: "custom-html",
    sourceUrl: source.sourceUrl,
    canonicalUrl: detailUrl,
    applyUrl: selectedApplication?.confident ? selectedApplication.candidate.url : detailUrl,
    paid: inferPaid(text),
  };
}
