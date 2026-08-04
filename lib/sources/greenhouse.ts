import type { OpportunityInput } from "@/lib/domain";
import { fetchJson } from "@/lib/sources/fetch";
import type { SourceAdapter } from "@/lib/sources/types";

type GreenhouseResponse = {
  jobs: Array<{
    id: number;
    title: string;
    content?: string;
    absolute_url: string;
    location?: { name?: string };
    metadata?: Array<{ name?: string; value?: string | string[] | null }>;
  }>;
};

function metadataText(metadata: GreenhouseResponse["jobs"][number]["metadata"]) {
  return (metadata ?? [])
    .flatMap((item) => {
      if (!item.name || item.value === null || item.value === undefined) return [];
      const value = Array.isArray(item.value) ? item.value.join(", ") : item.value;
      return value ? `${item.name}: ${value}` : [];
    })
    .join("\n");
}

export const greenhouseAdapter: SourceAdapter = {
  async fetch(source) {
    const token = source.boardToken?.trim();
    if (!token || !/^[a-zA-Z0-9_-]+$/.test(token)) throw new Error("Greenhouse source requires a valid board token");
    const endpoint = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true`;
    const payload = await fetchJson<GreenhouseResponse>(endpoint);
    return payload.jobs.map<OpportunityInput>((job) => ({
      externalId: String(job.id),
      company: source.company,
      position: job.title,
      description: [job.content ?? "", metadataText(job.metadata)].filter(Boolean).join("\n"),
      location: job.location?.name ?? "Unspecified",
      datePosted: null,
      sourceName: source.name,
      sourceType: "greenhouse",
      sourceUrl: source.sourceUrl,
      applyUrl: job.absolute_url,
    }));
  },
};
