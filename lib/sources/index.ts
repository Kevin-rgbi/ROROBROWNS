import type { SourceType } from "@/lib/domain";
import { ashbyAdapter } from "@/lib/sources/ashby";
import { customHtmlAdapter, customJsonAdapter } from "@/lib/sources/custom";
import { greenhouseAdapter } from "@/lib/sources/greenhouse";
import { leverAdapter } from "@/lib/sources/lever";
import type { SourceAdapter } from "@/lib/sources/types";

const adapters: Record<SourceType, SourceAdapter> = {
  greenhouse: greenhouseAdapter,
  lever: leverAdapter,
  ashby: ashbyAdapter,
  "custom-json": customJsonAdapter,
  "custom-html": customHtmlAdapter,
};

export function getSourceAdapter(type: SourceType) {
  return adapters[type];
}
