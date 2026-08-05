import type { MonitoredSource, SourceKind, SourceType } from "@/lib/domain";
import { ashbyAdapter } from "@/lib/sources/ashby";
import { calendarAdapter } from "@/lib/sources/calendar";
import { customHtmlAdapter, customJsonAdapter } from "@/lib/sources/custom";
import { feedAdapter } from "@/lib/sources/feed";
import { greenhouseAdapter } from "@/lib/sources/greenhouse";
import { leverAdapter } from "@/lib/sources/lever";
import { listingPageAdapter } from "@/lib/sources/listing-page";
import { programPageAdapter } from "@/lib/sources/program-page";
import { sitemapAdapter } from "@/lib/sources/sitemap";
import { searchQueryAdapter } from "@/lib/sources/search";
import type { SourceAdapter } from "@/lib/sources/types";

const adapters: Record<SourceType, SourceAdapter> = {
  greenhouse: greenhouseAdapter,
  lever: leverAdapter,
  ashby: ashbyAdapter,
  "custom-json": customJsonAdapter,
  "custom-html": customHtmlAdapter,
};

const kindAdapters: Partial<Record<SourceKind, SourceAdapter>> = {
  greenhouse: greenhouseAdapter,
  lever: leverAdapter,
  ashby: ashbyAdapter,
  custom_json: customJsonAdapter,
  custom_html: customHtmlAdapter,
  program_page: programPageAdapter,
  listing_page: listingPageAdapter,
  rss: feedAdapter,
  sitemap: sitemapAdapter,
  calendar: calendarAdapter,
  search_query: searchQueryAdapter,
};

export function getSourceAdapter(source: MonitoredSource | SourceType) {
  if (typeof source === "string") return adapters[source];
  if (source.sourceKind === "newsroom") return source.parser === "rss" ? feedAdapter : listingPageAdapter;
  return (source.sourceKind ? kindAdapters[source.sourceKind] : undefined) ?? adapters[source.sourceType];
}
