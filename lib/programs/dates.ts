import type { ParsedDateType, ParsedOpportunityDate } from "@/lib/domain";
import { cleanText } from "@/lib/normalization/parsers";

const MONTHS: Record<string, number> = {
  january: 0,
  jan: 0,
  february: 1,
  feb: 1,
  march: 2,
  mar: 2,
  april: 3,
  apr: 3,
  may: 4,
  june: 5,
  jun: 5,
  july: 6,
  jul: 6,
  august: 7,
  aug: 7,
  september: 8,
  sep: 8,
  sept: 8,
  october: 9,
  oct: 9,
  november: 10,
  nov: 10,
  december: 11,
  dec: 11,
};

const DATE_SOURCE = String.raw`(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+20\d{2})?|20\d{2}-\d{1,2}-\d{1,2}|\d{1,2}[/-]\d{1,2}[/-](?:20)?\d{2}`;
const DATE_PATTERN = new RegExp(DATE_SOURCE, "gi");

function parseDate(value: string, now: Date) {
  const normalized = value.replace(/(\d)(st|nd|rd|th)/gi, "$1").replace(/,/g, "").trim();
  const iso = normalized.match(/^(20\d{2})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));

  const numeric = normalized.match(/^(\d{1,2})[/-](\d{1,2})[/-]((?:20)?\d{2})$/);
  if (numeric) {
    const year = numeric[3].length === 2 ? Number(`20${numeric[3]}`) : Number(numeric[3]);
    return new Date(Date.UTC(year, Number(numeric[1]) - 1, Number(numeric[2])));
  }

  const named = normalized.match(/^([A-Za-z]+)\.?\s+(\d{1,2})(?:\s+(20\d{2}))?$/);
  if (!named) return null;
  const month = MONTHS[named[1].toLowerCase()];
  if (month === undefined) return null;
  const suppliedYear = named[3] ? Number(named[3]) : null;
  const year = suppliedYear ?? now.getUTCFullYear();
  const date = new Date(Date.UTC(year, month, Number(named[2])));
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (!suppliedYear && date < today) date.setUTCFullYear(year + 1);
  return date;
}

function splitSentences(text: string) {
  return cleanText(text)
    .replace(/\b((?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec))\.\s+(?=\d)/gi, "$1 ")
    .split(/(?<=[.!?])\s+|[•·]\s*/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function inferDateType(sentence: string, occurrenceIndex: number, occurrenceCount: number): ParsedDateType | null {
  const lower = sentence.toLowerCase();
  if (/\b(interviews?|interviewing)\b/.test(lower)) return "interview";
  if (/\b(info(?:rmation)? session|webinar|open house|office hours)\b/.test(lower)) return "info_session";
  if (/\b(priority|early action|guaranteed review)\b/.test(lower)) {
    if (occurrenceCount > 1 && occurrenceIndex === occurrenceCount - 1 && /\bfinal\b/.test(lower)) {
      return "application_deadline";
    }
    return "priority_deadline";
  }
  if (/\b(program|cohort|fellowship|internship|accelerator|course)\s+(?:runs?|takes? place|begins?|starts?)\b/.test(lower)) {
    return occurrenceIndex === 0 ? "program_start" : "program_end";
  }
  if (/\b(program|cohort|fellowship|internship|accelerator|course)\s+(?:ends?|concludes?|finishes?)\b/.test(lower)) return "program_end";
  if (/\b(applications?|registration)\s+(?:open|opens|reopen|reopens|begin|begins)|\bopening date\b/.test(lower)) return "application_open";
  if (/\b(deadline|apply by|applications? (?:close|closes|are due)|due by|submit by|last day to apply|no later than)\b/.test(lower)) {
    return "application_deadline";
  }
  return null;
}

export function parseProgramDates(text: string, now = new Date()): ParsedOpportunityDate[] {
  const parsed: ParsedOpportunityDate[] = [];
  const seen = new Set<string>();

  for (const sentence of splitSentences(text)) {
    const matches = [...sentence.matchAll(new RegExp(DATE_PATTERN.source, "gi"))];
    for (const [index, match] of matches.entries()) {
      const type = inferDateType(sentence, index, matches.length);
      if (!type || !match[0]) continue;
      const date = parseDate(match[0], now);
      if (!date || Number.isNaN(date.getTime()) || date.getUTCFullYear() < 2020 || date.getUTCFullYear() > 2100) continue;
      const key = `${type}:${date.toISOString()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      parsed.push({
        value: date.toISOString(),
        type,
        confidence: 0.98,
        sourceText: sentence.slice(0, 500),
      });
    }
  }

  return parsed;
}
