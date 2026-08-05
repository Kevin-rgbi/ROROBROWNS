import type { MonitoredSource, OpportunityCategory, OpportunityInput, OpportunitySubtype } from "@/lib/domain";
import { legacyOpportunityType } from "@/lib/programs/compatibility";
import { detectOpportunityPage, type OpportunityPageDecision } from "@/lib/programs/detection";
import { extractProgramFacts, type ProgramFacts } from "@/lib/programs/extraction";
import { maybeExtractProgramWithQwen } from "@/lib/ai/program-extraction";
import { cleanText } from "@/lib/normalization/parsers";
import { fetchWithPolicy } from "@/lib/sources/fetch";
import type { ApplicationLinkCandidate } from "@/lib/sources/application-links";
import type { SourceAdapter } from "@/lib/sources/types";
import { load } from "cheerio";
import { isUrlAllowedByRobots } from "@/lib/sources/robots";

export type ProgramPageResult = {
  input: OpportunityInput;
  facts: ProgramFacts;
  detection: OpportunityPageDecision;
};

function classifyProgram(title: string, text: string): { category: OpportunityCategory; subtype: OpportunitySubtype } {
  const value = `${title} ${text}`.toLowerCase();
  if (/\b(accelerator|incubator)\b/.test(value)) return { category: "entrepreneurship", subtype: "accelerator" };
  if (/\bventure studio\b/.test(value)) return { category: "entrepreneurship", subtype: "venture_studio" };
  if (/\b(founder program|student founders?|startup)\b/.test(value)) return { category: "entrepreneurship", subtype: "founder_program" };
  if (/\b(scholarship|tuition award)\b/.test(value)) return { category: "funding", subtype: "scholarship" };
  if (/\b(grant|funding program)\b/.test(value)) return { category: "funding", subtype: "grant" };
  if (/\bhackathon\b/.test(value)) return { category: "competition", subtype: "hackathon" };
  if (/\b(pitch competition|startup competition)\b/.test(value)) return { category: "competition", subtype: "pitch_competition" };
  if (/\b(competition|challenge|prize)\b/.test(value)) return { category: "competition", subtype: "pitch_competition" };
  if (/\b(conference|summit|symposium)\b/.test(value)) return { category: "conference", subtype: "conference" };
  if (/\b(fellowship|fellow program)\b/.test(value)) return { category: "research", subtype: "fellowship" };
  if (/\b(research experiences? for undergraduates|\breu\b)\b/.test(value)) return { category: "research", subtype: "reu" };
  if (/\b(research|scholars program)\b/.test(value)) return { category: "research", subtype: "research_program" };
  if (/\bleadership\b/.test(value)) return { category: "leadership", subtype: "leadership_program" };
  if (/\b(internship|intern)\b/.test(value)) return { category: "employment", subtype: "internship" };
  return { category: "education", subtype: "educational_program" };
}

function extractLocation(text: string, fallbackRemote: string) {
  const match = text.match(/\b(?:location|based in|program site)\s*[:–—-]\s*([A-Za-z .'-]+,\s*[A-Z]{2})\b/i)
    ?? text.match(/\b(?:location|based in|program site)\s*[:–—-]\s*([^.;|]{2,100}?)(?=\s+(?:eligibility|applicants?|undergraduate|the program|deadline|apply)\b|$)/i);
  if (match) return match[1].trim();
  return fallbackRemote === "Remote" ? "Remote" : "Unspecified";
}

export function parseProgramPage(
  html: string,
  pageUrl: string,
  source: MonitoredSource,
  now = new Date(),
): ProgramPageResult {
  const facts = extractProgramFacts(html, pageUrl, now);
  const title = facts.title || source.name;
  const { category, subtype } = classifyProgram(title, facts.description);
  const applyUrl = facts.officialApplicationUrl ?? facts.expressionOfInterestUrl ?? pageUrl;
  const detection = detectOpportunityPage({ facts, pageUrl, now });

  const input: OpportunityInput = {
    externalId: pageUrl,
    company: source.organization ?? source.company,
    position: title.slice(0, 300),
    description: facts.description,
    shortDescription: facts.description.slice(0, 320),
    location: extractLocation(facts.description, facts.remoteStatus),
    remoteStatus: facts.remoteStatus,
    opportunityType: legacyOpportunityType(subtype),
    category,
    subtype,
    programYear: facts.cohortYear,
    eligibility: facts.eligibilitySummary,
    deadline: facts.applicationDeadline,
    applicationOpenDate: facts.applicationOpenDate,
    applicationDeadline: facts.applicationDeadline,
    priorityDeadline: facts.priorityDeadline,
    rollingAdmissions: facts.rollingAdmissions,
    programStartDate: facts.programStartDate,
    programEndDate: facts.programEndDate,
    interviewDate: facts.interviewDate,
    infoSessionDate: facts.infoSessionDate,
    commitmentHoursPerWeek: facts.commitmentHoursPerWeek,
    programDurationText: facts.programDurationText,
    compensationType: facts.compensationType,
    stipendAmount: facts.stipendAmount,
    prizeAmount: facts.prizeAmount,
    fundingAmount: facts.fundingAmount,
    applicationFee: facts.applicationFee,
    contactInformation: facts.contactInformation,
    requiresResume: facts.requiresResume,
    requiresCv: facts.requiresCv,
    requiresEssay: facts.requiresEssay,
    requiresRecommendation: facts.requiresRecommendation,
    requiresPortfolio: facts.requiresPortfolio,
    requiresVideo: facts.requiresVideo,
    requiresTranscript: facts.requiresTranscript,
    cohortName: facts.cohortName,
    cohortYear: facts.cohortYear,
    programApplicationState: facts.programApplicationState,
    officialApplicationUrl: facts.officialApplicationUrl,
    officialProgramUrl: pageUrl,
    discoveryUrl: source.sourceUrl,
    initialDiscoveryChannel: "official_program_page",
    discoverySourceId: source.id,
    eligibilitySummary: facts.eligibilitySummary,
    educationLevels: facts.educationLevels,
    eligibleGraduationYears: facts.eligibleGraduationYears,
    citizenshipRequirement: facts.citizenshipRequirement,
    visaSponsorship: facts.visaSponsorship,
    ageRequirement: facts.ageRequirement,
    careerStage: facts.careerStage,
    disciplineTags: facts.disciplineTags,
    sectorTags: facts.sectorTags,
    locationType: facts.locationType,
    geographicRestrictions: facts.geographicRestrictions,
    parsedDates: facts.parsedDates,
    parserConfidence: Math.min(facts.parserConfidence, detection.confidence),
    sourceName: source.name,
    sourceType: source.sourceType,
    sourceKind: source.sourceKind ?? "program_page",
    sourceUrl: source.sourceUrl,
    applyUrl,
    canonicalUrl: pageUrl,
    paid: Boolean(facts.stipendAmount || facts.prizeAmount || facts.fundingAmount) || null,
  };

  return { input, facts, detection };
}

function pageLinkCandidates(html: string, pageUrl: string) {
  const $ = load(html);
  return $("a[href]").toArray().flatMap<ApplicationLinkCandidate>((element) => {
    const link = $(element);
    try {
      return [{
        url: new URL(link.attr("href") || "", pageUrl).toString(),
        label: cleanText(link.text() || link.attr("aria-label") || ""),
      }];
    } catch {
      return [];
    }
  });
}

export async function parseProgramPageWithFallback(
  html: string,
  pageUrl: string,
  source: MonitoredSource,
  now = new Date(),
): Promise<ProgramPageResult> {
  const deterministic = parseProgramPage(html, pageUrl, source, now);
  let facts: ProgramFacts;
  try {
    facts = await maybeExtractProgramWithQwen({ facts: deterministic.facts, linkCandidates: pageLinkCandidates(html, pageUrl) });
  } catch {
    return deterministic;
  }
  if (facts === deterministic.facts) return deterministic;
  const detection = detectOpportunityPage({ facts, pageUrl, now });
  const officialApplicationUrl = facts.officialApplicationUrl;
  return {
    facts,
    detection,
    input: {
      ...deterministic.input,
      eligibility: facts.eligibilitySummary,
      eligibilitySummary: facts.eligibilitySummary,
      fundingAmount: facts.fundingAmount,
      stipendAmount: facts.stipendAmount,
      officialApplicationUrl,
      applyUrl: officialApplicationUrl ?? deterministic.input.applyUrl,
      parserConfidence: Math.min(facts.parserConfidence, detection.confidence),
    },
  };
}

export const programPageAdapter: SourceAdapter = {
  async fetch(source) {
    if (!(await isUrlAllowedByRobots(source.sourceUrl))) return [];
    const response = await fetchWithPolicy(source.sourceUrl, { headers: { Accept: "text/html" } });
    const result = await parseProgramPageWithFallback(await response.text(), source.sourceUrl, source);
    return result.detection.decision === "accept" ? [result.input] : [];
  },
};

export async function fetchOfficialProgramPages(urls: string[], source: MonitoredSource) {
  const rows: OpportunityInput[] = [];
  for (const url of urls.slice(0, source.detailPageLimit ?? 20)) {
    try {
      if (!(await isUrlAllowedByRobots(url))) continue;
      const response = await fetchWithPolicy(url, { headers: { Accept: "text/html" } });
      const result = await parseProgramPageWithFallback(await response.text(), url, source);
      if (result.detection.decision === "accept") rows.push(result.input);
    } catch {
      // Isolate individual detail-page failures so the rest of a source still refreshes.
    }
  }
  return rows;
}
