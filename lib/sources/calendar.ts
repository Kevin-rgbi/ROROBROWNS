import type { MonitoredSource } from "@/lib/domain";
import { cleanText } from "@/lib/normalization/parsers";
import { fetchWithPolicy } from "@/lib/sources/fetch";
import { fetchOfficialProgramPages } from "@/lib/sources/program-page";
import type { SourceAdapter } from "@/lib/sources/types";
import { isUrlAllowedByRobots } from "@/lib/sources/robots";

export type CalendarOpportunityDraft = {
  title: string;
  description: string;
  url: string | null;
  startAt: Date;
  endAt: Date | null;
  location: string | null;
  sourceName: string;
};

const QUALIFYING = /\b(application|apply|research|funding|grant|scholarship|recruit|internship|fellowship|hackathon|competition|challenge|conference|showcase|selective workshop|accelerator|founder)\b/i;

function unfoldIcs(value: string) {
  return value.replace(/\r?\n[ \t]/g, "");
}

function unescapeIcs(value: string) {
  return value.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1");
}

function icsDate(value: string) {
  const compact = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?Z?)?$/);
  if (!compact) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return new Date(Date.UTC(
    Number(compact[1]),
    Number(compact[2]) - 1,
    Number(compact[3]),
    Number(compact[4] ?? 0),
    Number(compact[5] ?? 0),
    Number(compact[6] ?? 0),
  ));
}

function eventFields(block: string) {
  const fields = new Map<string, string>();
  for (const line of block.split(/\r?\n/)) {
    const separator = line.indexOf(":");
    if (separator < 0) continue;
    const key = line.slice(0, separator).split(";")[0].toUpperCase();
    fields.set(key, unescapeIcs(line.slice(separator + 1).trim()));
  }
  return fields;
}

export function parseCalendar(value: string, source: MonitoredSource): CalendarOpportunityDraft[] {
  if (value.trim().startsWith("[") || value.trim().startsWith("{")) {
    try {
      const payload = JSON.parse(value) as unknown;
      const rows = Array.isArray(payload) ? payload : (payload as { events?: unknown[] }).events ?? [];
      return rows.flatMap<CalendarOpportunityDraft>((item) => {
        if (!item || typeof item !== "object") return [];
        const record = item as Record<string, unknown>;
        const title = cleanText(String(record.title ?? record.summary ?? ""));
        const description = cleanText(String(record.description ?? ""));
        const startAt = icsDate(String(record.start ?? record.startAt ?? ""));
        if (!title || !startAt || !QUALIFYING.test(`${title} ${description}`)) return [];
        return [{
          title,
          description,
          url: typeof record.url === "string" ? record.url : null,
          startAt,
          endAt: icsDate(String(record.end ?? record.endAt ?? "")),
          location: typeof record.location === "string" ? cleanText(record.location) : null,
          sourceName: source.name,
        }];
      }).slice(0, source.detailPageLimit ?? 20);
    } catch {
      return [];
    }
  }

  const blocks = unfoldIcs(value).match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/gi) ?? [];
  return blocks.flatMap<CalendarOpportunityDraft>((block) => {
    const fields = eventFields(block);
    const title = cleanText(fields.get("SUMMARY") ?? "");
    const description = cleanText(fields.get("DESCRIPTION") ?? "");
    const startAt = icsDate(fields.get("DTSTART") ?? "");
    if (!title || !startAt || !QUALIFYING.test(`${title} ${description}`)) return [];
    return [{
      title,
      description,
      url: fields.get("URL") ?? null,
      startAt,
      endAt: icsDate(fields.get("DTEND") ?? ""),
      location: cleanText(fields.get("LOCATION") ?? "") || null,
      sourceName: source.name,
    }];
  }).slice(0, source.detailPageLimit ?? 20);
}

export const calendarAdapter: SourceAdapter = {
  async fetch(source) {
    if (!(await isUrlAllowedByRobots(source.sourceUrl))) return [];
    const response = await fetchWithPolicy(source.sourceUrl, { headers: { Accept: "text/calendar, application/json" } });
    const events = parseCalendar(await response.text(), source);
    const urls = events.flatMap((event) => event.url ? [event.url] : []);
    const detailed = await fetchOfficialProgramPages(urls, source);
    const resolvedUrls = new Set(detailed.map((row) => row.officialProgramUrl));
    const eventOnly = events.filter((event) => !event.url || !resolvedUrls.has(event.url)).map((event) => ({
      externalId: event.url ?? `${source.id}:${event.title}:${event.startAt.toISOString()}`,
      company: source.organization ?? source.company,
      position: event.title,
      description: event.description,
      location: event.location ?? "Unspecified",
      opportunityType: /hackathon/i.test(event.title) ? "Hackathon" as const : /competition|challenge/i.test(event.title) ? "Competition" as const : "Conference" as const,
      category: /hackathon|competition|challenge/i.test(event.title) ? "competition" as const : "conference" as const,
      subtype: /hackathon/i.test(event.title) ? "hackathon" as const : /competition|challenge/i.test(event.title) ? "pitch_competition" as const : "event" as const,
      programStartDate: event.startAt,
      programEndDate: event.endAt,
      officialProgramUrl: event.url ?? source.sourceUrl,
      discoveryUrl: source.sourceUrl,
      initialDiscoveryChannel: "official_listing" as const,
      discoverySourceId: source.id,
      sourceName: source.name,
      sourceType: source.sourceType,
      sourceKind: "calendar" as const,
      sourceUrl: source.sourceUrl,
      applyUrl: event.url ?? source.sourceUrl,
      canonicalUrl: event.url ?? source.sourceUrl,
    }));
    return [...detailed, ...eventOnly];
  },
};
