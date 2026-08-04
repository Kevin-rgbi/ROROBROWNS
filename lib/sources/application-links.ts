export type ApplicationLinkCandidate = {
  url: string;
  label: string;
};

export type ApplicationLinkSelection = {
  candidate: ApplicationLinkCandidate;
  confident: boolean;
};

const DIRECT_LABEL_PATTERN = /\b(apply|application|register|registration|submit|submission|interest form|sign up)\b/i;
const DIRECT_URL_PATTERN = /\/(apply|application|applications|register|registration|submit|form)(?:\/|$)/i;
const NON_APPLICATION_PATTERN = /\b(privacy|terms|cookie|contact|about|share|facebook|instagram|linkedin|twitter|x\.com|newsletter|subscribe|subscriber|subscription|mailing list|govdelivery|website feedback|support|tickets?|help desk|admissions?|enroll(?:ment)?|register to vote|voter registration)\b/i;

function scoreCandidate(candidate: ApplicationLinkCandidate) {
  let parsed: URL;
  try {
    parsed = new URL(candidate.url);
  } catch {
    return Number.NEGATIVE_INFINITY;
  }

  if (!["http:", "https:"].includes(parsed.protocol)) return Number.NEGATIVE_INFINITY;

  const label = candidate.label.trim();
  const host = parsed.hostname.toLowerCase();
  const urlText = `${parsed.pathname} ${parsed.search}`;
  let score = 0;

  if (host === "forms.gle" || (host === "docs.google.com" && parsed.pathname.startsWith("/forms/"))) score += 200;
  if (DIRECT_LABEL_PATTERN.test(label)) score += 100;
  if (DIRECT_URL_PATTERN.test(parsed.pathname)) score += 70;
  if (/\b(form|questionnaire)\b/i.test(urlText)) score += 40;
  if (/\b(view|learn more|details|job posting|opportunity)\b/i.test(label)) score += 10;
  if (NON_APPLICATION_PATTERN.test(`${label} ${host} ${urlText}`)) score -= 200;
  if (host.endsWith(".edu") && /^\/(?:apply|apply-now)\/?$/i.test(parsed.pathname)) score -= 200;
  if (host.endsWith(".edu") && /^\/ga\/(?:apply|applying)\/?$/i.test(parsed.pathname)) score -= 200;

  return score;
}

export function rankApplicationLinks(candidates: ApplicationLinkCandidate[]) {
  const unique = new Map<string, ApplicationLinkCandidate>();
  for (const candidate of candidates) {
    try {
      const parsed = parsePublicUrl(candidate.url);
      parsed.hash = "";
      const url = parsed.toString();
      if (!unique.has(url)) unique.set(url, { ...candidate, url });
    } catch {
      // Ignore malformed and non-public link values from scraped markup.
    }
  }

  return [...unique.values()]
    .map((candidate, index) => ({ candidate, index, score: scoreCandidate(candidate) }))
    .filter(({ score }) => Number.isFinite(score) && score > -100)
    .sort((left, right) => right.score - left.score || left.index - right.index);
}

export function chooseApplicationLink(candidates: ApplicationLinkCandidate[]): ApplicationLinkSelection | undefined {
  const [best] = rankApplicationLinks(candidates);
  if (!best) return undefined;
  return { candidate: best.candidate, confident: best.score >= 70 };
}
import { parsePublicUrl } from "@/lib/security/url";
