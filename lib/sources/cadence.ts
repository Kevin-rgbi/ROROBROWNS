import type { MonitoredSource } from "@/lib/domain";

export type RefreshTrigger = "cron" | "manual";

export function isSourceDue(source: MonitoredSource, now = new Date()) {
  if (!source.enabled) return false;
  const lastAttempt = source.lastCheckedAt ?? source.lastSuccessfulAt;
  if (!lastAttempt) return true;
  const intervalHours = Math.min(720, Math.max(24, source.refreshIntervalHours ?? 24));
  return now.getTime() - lastAttempt.getTime() >= intervalHours * 60 * 60 * 1_000;
}

export function selectDueSources(sources: MonitoredSource[], trigger: RefreshTrigger, now = new Date()) {
  return sources.filter((source) => source.enabled && (trigger === "manual" || isSourceDue(source, now)));
}
