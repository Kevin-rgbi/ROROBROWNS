import { load } from "cheerio";
import type { OpportunityInput } from "@/lib/domain";
import { chooseApplicationLinkWithQwen } from "@/lib/ai/application-link";
import { chooseApplicationLink, rankApplicationLinks, type ApplicationLinkCandidate } from "@/lib/sources/application-links";
import { fetchWithPolicy } from "@/lib/sources/fetch";
import { fetchLspacePrograms, isLspaceProgramCatalog } from "@/lib/sources/lspace";
import { extractOfficialProgramCandidates, isViableOfficialProgramTitle } from "@/lib/sources/official-html";
import { getCuratedSourceMetadata } from "@/lib/sources/registry";
import type { SourceAdapter } from "@/lib/sources/types";
import { parseProgramPageWithFallback } from "@/lib/sources/program-page";

function stringValue(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) if (typeof record[key] === "string" && record[key]) return record[key] as string;
  return undefined;
}

function numberValue(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number") return value;
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return undefined;
}

function dateValue(record: Record<string, unknown>, keys: string[]) {
  const value = stringValue(record, keys);
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function findArray(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  const record = payload as Record<string, unknown>;
  for (const key of ["jobs", "opportunities", "results", "data", "items"]) if (Array.isArray(record[key])) return record[key] as unknown[];
  return [];
}

export const customJsonAdapter: SourceAdapter = {
  async fetch(source) {
    const response = await fetchWithPolicy(source.sourceUrl, { headers: { Accept: "application/json" } });
    const records = findArray(await response.json()).filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"));
    return records.flatMap<OpportunityInput>((record) => {
      const position = stringValue(record, ["title", "position", "name"]);
      const applyUrl = stringValue(record, ["applyUrl", "apply_url", "url", "absolute_url"]);
      if (!position || !applyUrl) return [];
      return [{
        externalId: String(record.id ?? applyUrl),
        company: stringValue(record, ["company", "organization", "employer"]) ?? source.company,
        position,
        description: stringValue(record, ["description", "content", "summary"]) ?? "",
        location: stringValue(record, ["location", "city"]) ?? "Unspecified",
        employmentType: stringValue(record, ["employmentType", "commitment", "type"]) ?? null,
        requiredGraduationYear: stringValue(record, ["requiredGraduationYear", "graduationYear", "gradYear"]) ?? null,
        requiredMajor: stringValue(record, ["requiredMajor", "major", "degree"]) ?? null,
        minimumGpa: numberValue(record, ["minimumGpa", "minimum_gpa", "gpa"]) ?? null,
        eligibility: stringValue(record, ["eligibility", "requirements", "qualifications"]) ?? null,
        deadline: dateValue(record, ["deadline", "deadlineAt", "applyBy", "applicationsCloseAt"]),
        datePosted: dateValue(record, ["datePosted", "publishedAt", "postedAt", "created_at"]),
        sourceName: source.name,
        sourceType: "custom-json",
        sourceUrl: source.sourceUrl,
        applyUrl,
      }];
    });
  },
};

export const customHtmlAdapter: SourceAdapter = {
  async fetch(source) {
    if (isLspaceProgramCatalog(source.sourceUrl)) return fetchLspacePrograms(source);
    const response = await fetchWithPolicy(source.sourceUrl, { headers: { Accept: "text/html" } });
    const sourceHtml = await response.text();
    const curated = getCuratedSourceMetadata(source.name);
    if (curated) {
      const candidates = extractOfficialProgramCandidates(sourceHtml, source, curated);
      const rows: OpportunityInput[] = [];
      for (const candidate of candidates) {
        try {
          const detailResponse = await fetchWithPolicy(candidate.url, { headers: { Accept: "text/html" } });
          const result = await parseProgramPageWithFallback(await detailResponse.text(), candidate.url, source);
          if (result.detection.decision === "accept" && isViableOfficialProgramTitle(result.input.position)) rows.push(result.input);
        } catch {
          // A single inaccessible detail page must not fail the rest of an official source.
        }
      }
      if (rows.length) return rows;
      const fallback = await parseProgramPageWithFallback(sourceHtml, source.sourceUrl, source);
      return fallback.detection.decision === "accept" && isViableOfficialProgramTitle(fallback.input.position) ? [fallback.input] : [];
    }
    const $ = load(sourceHtml);
    const parsedRows: Array<{
      index: number;
      externalId?: string;
      position: string;
      description: string;
      location: string;
      candidates: ApplicationLinkCandidate[];
    }> = [];
    const rows: OpportunityInput[] = [];
    $("article, .node, li, .job, .opportunity, [data-job-id]").each((index, element) => {
      const node = $(element);
      const candidates = node.find("a[href]").toArray().flatMap<ApplicationLinkCandidate>((element) => {
        const link = $(element);
        const href = link.attr("href")?.trim();
        if (!href || href.startsWith("#")) return [];
        try {
          return [{ url: new URL(href, source.sourceUrl).toString(), label: link.text().trim() }];
        } catch {
          return [];
        }
      });
      const position = node.find("h1,h2,h3,h4,.title").first().text().trim() || candidates[0]?.label;
      if (!candidates.length || !position || position.length > 300) return;
      parsedRows.push({
        index,
        externalId: node.attr("data-job-id"),
        position,
        description: node.text(),
        location: node.find(".location,[data-location]").first().text().trim() || "Unspecified",
        candidates,
      });
    });

    let qwenSelectionsRemaining = 8;
    for (const row of parsedRows.slice(0, 500)) {
      const rankedCandidates = rankApplicationLinks(row.candidates).map(({ candidate }) => candidate);
      const deterministic = chooseApplicationLink(rankedCandidates);
      if (!deterministic) continue;

      let selected = deterministic.candidate;
      if (!deterministic.confident && rankedCandidates.length > 1 && qwenSelectionsRemaining > 0) {
        qwenSelectionsRemaining -= 1;
        try {
          selected = await chooseApplicationLinkWithQwen(row.position, rankedCandidates) ?? selected;
        } catch {
          // AI Gateway is an optional fallback; deterministic extraction keeps refreshes working.
        }
      }

      rows.push({
        externalId: row.externalId ?? `${row.index}-${selected.url}`,
        company: source.company,
        position: row.position,
        description: row.description,
        location: row.location,
        sourceName: source.name,
        sourceType: "custom-html",
        sourceUrl: source.sourceUrl,
        applyUrl: selected.url,
      });
    }
    return rows;
  },
};
