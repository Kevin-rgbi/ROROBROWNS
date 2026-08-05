"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, Search, ShieldQuestion, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { DiscoveryQueryRecord, DiscoveryReviewItemRecord, MissedOpportunityRecord } from "@/lib/db/schema";
import { formatRefreshTimestamp } from "@/lib/refresh/status";

type KindHealth = {
  sourceKind: string;
  runs: number;
  discovered: number;
  inserted: number;
  errors: number;
  lastRunAt: Date | null;
};

type CoverageMetrics = {
  monitoredSources: number;
  enabledSources: number;
  pendingReview: number;
  unresolvedMisses: number;
};

export function DiscoveryWorkspace({
  queries,
  reviewItems,
  missed,
  kindHealth,
  metrics,
}: {
  queries: DiscoveryQueryRecord[];
  reviewItems: DiscoveryReviewItemRecord[];
  missed: MissedOpportunityRecord[];
  kindHealth: KindHealth[];
  metrics: CoverageMetrics;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [reporting, setReporting] = useState(false);

  async function mutate(url: string, method: string, body: unknown) {
    const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(result.error?.message ?? "Update failed");
      return false;
    }
    setError("");
    router.refresh();
    return true;
  }

  async function reportMissed(formData: FormData) {
    setReporting(true);
    await mutate("/api/opportunities/report-missed", "POST", {
      url: formData.get("url"),
      discoveredVia: formData.get("discoveredVia"),
      notes: formData.get("notes") || undefined,
    });
    setReporting(false);
  }

  const pending = reviewItems.filter((item) => item.status === "pending");
  const openMisses = missed.filter((item) => !item.resolvedAt);

  return <div className="space-y-6">
    {error && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[
        ["Monitored sources", metrics.monitoredSources, `${metrics.enabledSources} enabled`],
        ["Controlled queries", queries.length, `${queries.filter((query) => query.enabled).length} enabled`],
        ["Pending review", metrics.pendingReview, "Low-confidence or policy-sensitive"],
        ["Unresolved misses", metrics.unresolvedMisses, "Coverage feedback"],
      ].map(([label, value, detail]) => <Card key={String(label)}><CardContent className="p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 font-mono text-3xl font-semibold">{value}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></CardContent></Card>)}
    </div>

    <Card>
      <CardHeader><CardTitle>Report a missed opportunity</CardTitle><CardDescription>Submit an official public page. The scanner imports it, diagnoses the coverage gap, and adds a review item.</CardDescription></CardHeader>
      <CardContent><form action={reportMissed} className="grid gap-4 lg:grid-cols-[minmax(280px,1.5fr)_180px_minmax(220px,1fr)_auto] lg:items-end">
        <div className="space-y-2"><Label htmlFor="missed-url">Official opportunity URL</Label><Input id="missed-url" name="url" type="url" placeholder="https://organization.org/program/apply" required /></div>
        <div className="space-y-2"><Label htmlFor="discovered-via">Where you found it</Label><Select name="discoveredVia" defaultValue="manual"><SelectTrigger id="discovered-via"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="manual">Web page</SelectItem><SelectItem value="instagram">Instagram</SelectItem><SelectItem value="newsletter">Newsletter</SelectItem><SelectItem value="social">Other social</SelectItem><SelectItem value="other">Other</SelectItem></SelectContent></Select></div>
        <div className="space-y-2"><Label htmlFor="missed-notes">Notes</Label><Input id="missed-notes" name="notes" placeholder="What made this relevant?" /></div>
        <Button disabled={reporting}><Search className="size-4" />{reporting ? "Checking…" : "Import and diagnose"}</Button>
      </form></CardContent>
    </Card>

    <div className="grid gap-6 xl:grid-cols-2">
      <Card><CardHeader><CardTitle>Controlled search queries</CardTitle><CardDescription>Official-domain discovery only. Disabled by default until a Brave API key is configured.</CardDescription></CardHeader><CardContent className="space-y-3">{queries.map((query) => <div key={query.id} className="rounded-lg border p-4"><div className="flex items-start justify-between gap-4"><div className="min-w-0"><p className="font-medium leading-6">{query.query}</p><p className="mt-1 text-xs text-muted-foreground">Only approved official domains are imported automatically.</p></div><Switch checked={query.enabled} onCheckedChange={(enabled) => mutate("/api/admin/discovery-queries", "PATCH", { id: query.id, enabled })} aria-label={`${query.enabled ? "Disable" : "Enable"} search query`} /></div><form action={async (formData) => { await mutate("/api/admin/discovery-queries", "PATCH", { id: query.id, allowedDomains: String(formData.get("allowedDomains") || "").split(",").map((value) => value.trim()).filter(Boolean) }); }} className="mt-3 flex gap-2"><Input className="h-8 font-mono text-xs" name="allowedDomains" defaultValue={query.allowedDomains.join(", ")} placeholder="nasa.gov, nih.gov" aria-label={`Allowed domains for ${query.query}`} /><Button type="submit" size="sm" variant="outline">Save domains</Button></form><div className="mt-3 flex flex-wrap items-center gap-3"><Badge variant="outline">{query.resultCount} results</Badge><Badge variant="outline">{query.usefulResultCount} useful</Badge><Select value={String(query.refreshIntervalHours)} onValueChange={(value) => mutate("/api/admin/discovery-queries", "PATCH", { id: query.id, refreshIntervalHours: Number(value) })}><SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="24">Every day</SelectItem><SelectItem value="72">Every 3 days</SelectItem><SelectItem value="168">Every week</SelectItem><SelectItem value="336">Every 2 weeks</SelectItem></SelectContent></Select></div></div>)}{!queries.length && <Empty message="Discovery query seeds will appear after the next registry sync." />}</CardContent></Card>

      <Card><CardHeader><CardTitle>Source-kind health</CardTitle><CardDescription>Recent discovery output grouped by adapter kind.</CardDescription></CardHeader><CardContent className="space-y-3">{kindHealth.map((row) => <div key={row.sourceKind} className="grid grid-cols-[minmax(120px,1fr)_repeat(3,70px)] items-center gap-2 rounded-lg border p-3 text-sm"><div><p className="font-medium capitalize">{row.sourceKind.replaceAll("_", " ")}</p><p className="text-xs text-muted-foreground">{row.lastRunAt ? formatRefreshTimestamp(row.lastRunAt) : "Not run yet"}</p></div><Metric label="Runs" value={row.runs} /><Metric label="Found" value={row.discovered} /><Metric label="Errors" value={row.errors} warning={row.errors > 0} /></div>)}{!kindHealth.length && <Empty message="Source health will populate after the next refresh." />}</CardContent></Card>
    </div>

    <div className="grid gap-6 xl:grid-cols-2">
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><ShieldQuestion className="size-4 text-amber-500" />Review queue</CardTitle><CardDescription>Graduation-year restrictions, low parser confidence, and reported coverage gaps stay here for a human decision.</CardDescription></CardHeader><CardContent className="space-y-3">{pending.map((item) => <div key={item.id} className="rounded-lg border p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-medium">{item.title}</p><p className="mt-1 text-xs text-muted-foreground">{item.reviewType.replaceAll("_", " ")} · {formatRefreshTimestamp(item.createdAt)}</p></div>{item.confidence !== null && <Badge variant="outline">{Math.round(item.confidence * 100)}% confidence</Badge>}</div><pre className="mt-3 max-h-28 overflow-auto whitespace-pre-wrap rounded bg-muted p-3 text-xs text-muted-foreground">{JSON.stringify(item.details, null, 2)}</pre><div className="mt-3 flex gap-2"><Button size="sm" onClick={() => mutate("/api/admin/review-items", "PATCH", { id: item.id, status: "resolved", resolutionNotes: "Reviewed and accepted" })}><Check className="size-4" />Resolve</Button><Button size="sm" variant="outline" onClick={() => mutate("/api/admin/review-items", "PATCH", { id: item.id, status: "dismissed", resolutionNotes: "Reviewed and dismissed" })}>Dismiss</Button></div></div>)}{!pending.length && <Empty message="Nothing is waiting for review." />}</CardContent></Card>

      <Card><CardHeader><CardTitle className="flex items-center gap-2"><TriangleAlert className="size-4 text-amber-500" />Coverage feedback</CardTitle><CardDescription>Missed pages become measurable scanner improvements instead of disappearing into notes.</CardDescription></CardHeader><CardContent className="space-y-3">{openMisses.map((item) => <div key={item.id} className="rounded-lg border p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><a href={item.submittedUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 truncate font-medium text-primary hover:underline">{new URL(item.submittedUrl).hostname}<ExternalLink className="size-3 shrink-0" /></a><p className="mt-1 text-xs text-muted-foreground">{item.sourceGap?.replaceAll("_", " ") ?? "Coverage gap pending diagnosis"}</p></div><Badge variant={item.alreadyKnown ? "outline" : "secondary"}>{item.alreadyKnown ? "Already known" : "Imported"}</Badge></div>{item.suggestedFix && <p className="mt-3 text-sm text-muted-foreground">{item.suggestedFix}</p>}<Button className="mt-3" size="sm" variant="outline" onClick={() => mutate("/api/admin/missed-opportunities", "PATCH", { id: item.id, resolved: true, resolutionNotes: "Coverage feedback reviewed" })}><Check className="size-4" />Mark resolved</Button></div>)}{!openMisses.length && <Empty message="No unresolved coverage gaps." />}</CardContent></Card>
    </div>
  </div>;
}

function Metric({ label, value, warning = false }: { label: string; value: number; warning?: boolean }) {
  return <div className="text-right"><p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p><p className={warning ? "font-mono font-semibold text-amber-600" : "font-mono font-semibold"}>{value}</p></div>;
}

function Empty({ message }: { message: string }) {
  return <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{message}</p>;
}
