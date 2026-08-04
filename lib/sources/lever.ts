import type { OpportunityInput } from "@/lib/domain";
import { fetchJson } from "@/lib/sources/fetch";
import type { SourceAdapter } from "@/lib/sources/types";

type LeverPosting = {
  id: string;
  text: string;
  descriptionPlain?: string;
  description?: string;
  hostedUrl: string;
  applyUrl?: string;
  createdAt?: number;
  categories?: { location?: string; commitment?: string; team?: string };
  lists?: Array<{ text?: string; content?: string }>;
};

export const leverAdapter: SourceAdapter = {
  async fetch(source) {
    const token = source.boardToken?.trim();
    if (!token || !/^[a-zA-Z0-9_-]+$/.test(token)) throw new Error("Lever source requires a valid board token");
    const payload = await fetchJson<LeverPosting[]>(`https://api.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`);
    return payload.map<OpportunityInput>((job) => ({
      externalId: job.id,
      company: source.company,
      position: job.text,
      description: [job.descriptionPlain ?? job.description, ...(job.lists ?? []).map((item) => `${item.text ?? ""} ${item.content ?? ""}`)].filter(Boolean).join("\n"),
      location: job.categories?.location ?? "Unspecified",
      employmentType: job.categories?.commitment ?? null,
      datePosted: job.createdAt ? new Date(job.createdAt) : null,
      sourceName: source.name,
      sourceType: "lever",
      sourceUrl: source.sourceUrl,
      applyUrl: job.applyUrl ?? job.hostedUrl,
    }));
  },
};
