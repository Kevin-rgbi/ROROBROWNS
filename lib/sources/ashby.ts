import type { OpportunityInput } from "@/lib/domain";
import { fetchJson } from "@/lib/sources/fetch";
import type { SourceAdapter } from "@/lib/sources/types";

type AshbyResponse = {
  jobs: Array<{
    id?: string;
    title: string;
    location?: string;
    descriptionPlain?: string;
    descriptionHtml?: string;
    jobUrl: string;
    applyUrl?: string;
    publishedAt?: string;
    employmentType?: string;
    isRemote?: boolean;
  }>;
};

export const ashbyAdapter: SourceAdapter = {
  async fetch(source) {
    const token = source.boardToken?.trim();
    if (!token || !/^[a-zA-Z0-9_-]+$/.test(token)) throw new Error("Ashby source requires a valid board token");
    const payload = await fetchJson<AshbyResponse>(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}`);
    return payload.jobs.map<OpportunityInput>((job) => ({
      externalId: job.id ?? job.jobUrl,
      company: source.company,
      position: job.title,
      description: job.descriptionHtml ?? job.descriptionPlain ?? "",
      location: job.location ?? (job.isRemote ? "Remote" : "Unspecified"),
      remoteStatus: job.isRemote ? "Remote" : undefined,
      employmentType: job.employmentType ?? null,
      datePosted: job.publishedAt ? new Date(job.publishedAt) : null,
      sourceName: source.name,
      sourceType: "ashby",
      sourceUrl: source.sourceUrl,
      applyUrl: job.applyUrl ?? job.jobUrl,
    }));
  },
};
