import type { MonitoredSource, OpportunityInput } from "@/lib/domain";

export interface SourceAdapter {
  fetch(source: MonitoredSource): Promise<OpportunityInput[]>;
}

export type FetchJson = <T>(url: string) => Promise<T>;
