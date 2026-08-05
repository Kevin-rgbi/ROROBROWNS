import * as cheerio from "cheerio";
import type { ProgramApplicationState, RemoteStatus } from "@/lib/domain";
import { cleanText, extractEligibilitySummary, inferRemoteStatus } from "@/lib/normalization/parsers";
import { chooseApplicationLink, type ApplicationLinkCandidate } from "@/lib/sources/application-links";
import { parseProgramDates } from "@/lib/programs/dates";

export type ProgramFacts = {
  title: string | null;
  description: string;
  applicationOpenDate: Date | null;
  applicationDeadline: Date | null;
  priorityDeadline: Date | null;
  programStartDate: Date | null;
  programEndDate: Date | null;
  interviewDate: Date | null;
  infoSessionDate: Date | null;
  rollingAdmissions: boolean | null;
  programApplicationState: ProgramApplicationState;
  commitmentHoursPerWeek: number | null;
  programDurationText: string | null;
  compensationType: string | null;
  stipendAmount: string | null;
  prizeAmount: string | null;
  fundingAmount: string | null;
  applicationFee: string | null;
  contactInformation: string | null;
  requiresResume: boolean | null;
  requiresCv: boolean | null;
  requiresEssay: boolean | null;
  requiresRecommendation: boolean | null;
  requiresPortfolio: boolean | null;
  requiresVideo: boolean | null;
  requiresTranscript: boolean | null;
  cohortName: string | null;
  cohortYear: number | null;
  eligibilitySummary: string | null;
  educationLevels: string[];
  eligibleGraduationYears: number[];
  citizenshipRequirement: string | null;
  visaSponsorship: string | null;
  ageRequirement: string | null;
  careerStage: string[];
  disciplineTags: string[];
  sectorTags: string[];
  remoteStatus: RemoteStatus;
  locationType: string | null;
  geographicRestrictions: string[];
  officialApplicationUrl: string | null;
  expressionOfInterestUrl: string | null;
  officialProgramUrl: string;
  parsedDates: ReturnType<typeof parseProgramDates>;
  parserConfidence: number;
};

function firstDate(facts: ReturnType<typeof parseProgramDates>, type: (typeof facts)[number]["type"]) {
  const value = facts.find((date) => date.type === type)?.value;
  return value ? new Date(value) : null;
}

function resolveLink(href: string | undefined, pageUrl: string) {
  if (!href) return null;
  try {
    const parsed = new URL(href, pageUrl);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function extractAmount(text: string, context: RegExp) {
  const sentences = text.split(/(?<=[.!?])\s+/);
  for (const sentence of sentences) {
    if (!context.test(sentence)) continue;
    const amount = sentence.match(/\$\s?\d[\d,]*(?:\.\d{1,2})?(?:\s*(?:k|million))?/i)?.[0];
    if (amount) return amount.replace(/^\$\s+/, "$");
  }
  return null;
}

function requirement(text: string, noun: RegExp) {
  const sentences = text.split(/(?<=[.!?])\s+/).filter((sentence) => noun.test(sentence));
  if (!sentences.length) return null;
  return sentences.some((sentence) => /\b(submit|include|provide|upload|require|must|application materials?)\b/i.test(sentence));
}

function snippets(text: string, pattern: RegExp) {
  return text
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => pattern.test(sentence))
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function inferEducationLevels(text: string) {
  const levels: string[] = [];
  if (/\b(undergraduate|college student|bachelor'?s|freshm[ae]n|sophomore|junior|senior)\b/i.test(text)) levels.push("undergraduate");
  if (/\b(graduate student|master'?s|mba)\b/i.test(text)) levels.push("graduate");
  if (/\b(ph\.?d|doctoral)\b/i.test(text)) levels.push("doctoral");
  if (/\b(high school|secondary school)\b/i.test(text)) levels.push("high_school");
  if (/\b(no degree requirement|degree (?:is )?not required|all education levels)\b/i.test(text)) levels.push("no_degree_requirement");
  return levels;
}

function inferState(text: string, now: Date, applicationOpenDate: Date | null, applicationDeadline: Date | null): ProgramApplicationState {
  if (/\b(applications? (?:are )?closed|application period (?:has )?ended|no longer accepting applications?)\b/i.test(text)) return "closed";
  if (applicationDeadline && applicationDeadline < now) return "closed";
  if (/\b(reviewed on a rolling basis|rolling admissions?|applications? accepted on a rolling basis)\b/i.test(text)) return "rolling";
  if (/\b(expressions? of interest|interest form|join (?:the )?interest list)\b/i.test(text)) return "expression_of_interest";
  if (applicationOpenDate && applicationOpenDate > now) return "opening_soon";
  if (/\b(apply now|applications? (?:are )?open|applications? (?:close|are due)|application deadline)\b/i.test(text)) return "open";
  return "uncertain";
}

export function extractProgramFacts(html: string, pageUrl: string, now = new Date()): ProgramFacts {
  const $ = cheerio.load(html);
  $("script, style, noscript, nav, footer, svg").remove();

  const title = cleanText($("meta[property='og:title']").attr("content") ?? $("h1").first().text() ?? $("title").text()) || null;
  const text = cleanText($("main").length ? $("main").text() : $("body").text());
  const parsedDates = parseProgramDates(text, now);
  const applicationOpenDate = firstDate(parsedDates, "application_open");
  const applicationDeadline = firstDate(parsedDates, "application_deadline");
  const priorityDeadline = firstDate(parsedDates, "priority_deadline");
  const programStartDate = firstDate(parsedDates, "program_start");
  const programEndDate = firstDate(parsedDates, "program_end");
  const interviewDate = firstDate(parsedDates, "interview");
  const infoSessionDate = firstDate(parsedDates, "info_session");

  const allLinks: ApplicationLinkCandidate[] = [];
  const interestLinks: ApplicationLinkCandidate[] = [];
  $("a[href]").each((_, element) => {
    const url = resolveLink($(element).attr("href"), pageUrl);
    if (!url) return;
    const label = cleanText($(element).text() || $(element).attr("aria-label") || "");
    const candidate = { url, label };
    if (/\b(expression of interest|interest form|interest list|register interest)\b/i.test(`${label} ${url}`)) interestLinks.push(candidate);
    else allLinks.push(candidate);
  });
  const applicationSelection = chooseApplicationLink(allLinks);
  const expressionSelection = chooseApplicationLink(interestLinks);

  const rollingAdmissions = /\b(reviewed on a rolling basis|rolling admissions?|applications? accepted on a rolling basis)\b/i.test(text) ? true : null;
  const hours = text.match(/\b(\d{1,3}(?:\.\d+)?)\s*(?:-|to)?\s*hours?\s+per\s+week\b/i);
  const duration = text.match(/\b(?:program|cohort|fellowship|internship|accelerator)\s+(?:runs?|lasts?)\s+([^.;]{3,160})/i)?.[1] ?? null;
  const years = [...text.matchAll(/\b(20(?:2[0-9]|3[0-9]))\b/g)].map((match) => Number(match[1]));
  const cohortYear = Number(title?.match(/\b(20(?:2[0-9]|3[0-9]))\b/)?.[1] ?? text.match(/\b(20(?:2[0-9]|3[0-9]))\s+cohort\b/i)?.[1] ?? 0) || null;
  const graduationYears = snippets(text, /\b(class of|graduat(?:e|ing|ion)|expected grad)\b/i)
    .flatMap((sentence) => [...sentence.matchAll(/\b(20(?:2[0-9]|3[0-9]))\b/g)].map((match) => Number(match[1])));
  const citizenship = snippets(text, /\b(citizen|permanent resident|nationality)\b/i)[0] ?? null;
  const visa = snippets(text, /\b(visa|sponsor(?:ship)?)\b/i)[0] ?? null;
  const age = snippets(text, /\b(?:age|aged|years old|18\+)\b/i)[0] ?? null;
  const geographicRestrictions = snippets(text, /\b(must (?:live|reside|be located)|residents? of|based in|open to (?:students|applicants) (?:in|from))\b/i).slice(0, 5);
  const remoteStatus = inferRemoteStatus(text);
  const contactInformation = text.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i)?.[0] ?? null;

  const disciplinePatterns: Array<[string, RegExp]> = [
    ["software engineering", /\bsoftware engineering\b/i],
    ["artificial intelligence", /\b(?:artificial intelligence|clinical ai|machine learning)\b/i],
    ["data science", /\bdata science\b/i],
    ["engineering", /\bengineering\b/i],
    ["healthcare", /\b(?:healthcare|clinical|biomedical)\b/i],
    ["entrepreneurship", /\b(?:entrepreneurship|founder|startup)\b/i],
  ];
  const disciplineTags = disciplinePatterns.filter(([, pattern]) => pattern.test(text)).map(([tag]) => tag);
  const sectorTags = disciplineTags.filter((tag) => ["healthcare", "entrepreneurship"].includes(tag));

  const stipendAmount = extractAmount(text, /\bstipend\b/i);
  const prizeAmount = extractAmount(text, /\b(prize|award)\b/i);
  const fundingAmount = extractAmount(text, /\b(funding|grant|investment)\b/i);
  const applicationFee = extractAmount(text, /\b(application fee|fee to apply)\b/i);
  const compensationType = stipendAmount ? "stipend" : prizeAmount ? "prize" : fundingAmount ? "funding" : null;
  const programApplicationState = inferState(text, now, applicationOpenDate, applicationDeadline);
  const signalCount = [title, parsedDates.length, applicationSelection, extractEligibilitySummary(text), contactInformation].filter(Boolean).length;

  return {
    title,
    description: text,
    applicationOpenDate,
    applicationDeadline,
    priorityDeadline,
    programStartDate,
    programEndDate,
    interviewDate,
    infoSessionDate,
    rollingAdmissions,
    programApplicationState,
    commitmentHoursPerWeek: hours ? Number(hours[1]) : null,
    programDurationText: duration ? cleanText(duration) : null,
    compensationType,
    stipendAmount,
    prizeAmount,
    fundingAmount,
    applicationFee,
    contactInformation,
    requiresResume: requirement(text, /\bresume\b/i),
    requiresCv: requirement(text, /\bcv\b|curriculum vitae/i),
    requiresEssay: requirement(text, /\bessay\b|personal statement/i),
    requiresRecommendation: requirement(text, /\brecommendation|reference letter/i),
    requiresPortfolio: requirement(text, /\bportfolio\b/i),
    requiresVideo: requirement(text, /\bvideo\b/i),
    requiresTranscript: requirement(text, /\btranscript\b/i),
    cohortName: title?.match(/\b([^—|:-]+?\s+cohort)\b/i)?.[1] ?? null,
    cohortYear,
    eligibilitySummary: extractEligibilitySummary(text),
    educationLevels: inferEducationLevels(text),
    eligibleGraduationYears: [...new Set(graduationYears)],
    citizenshipRequirement: citizenship,
    visaSponsorship: visa,
    ageRequirement: age,
    careerStage: inferEducationLevels(text),
    disciplineTags,
    sectorTags,
    remoteStatus,
    locationType: remoteStatus === "Unspecified" ? null : remoteStatus.toLowerCase(),
    geographicRestrictions,
    officialApplicationUrl: applicationSelection?.candidate.url ?? null,
    expressionOfInterestUrl: expressionSelection?.candidate.url ?? null,
    officialProgramUrl: pageUrl,
    parsedDates,
    parserConfidence: Math.min(0.99, 0.45 + signalCount * 0.1 + Math.min(years.length, 2) * 0.02),
  };
}
