import { desc } from "drizzle-orm";
import { DiscoveryWorkspace } from "@/components/admin/discovery-workspace";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { getDb, hasDatabase } from "@/lib/db";
import { discoveryQueries, discoveryReviewItems, missedOpportunities, refreshSourceResults, sources } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export default async function DiscoveryPage() {
  let sourceRows: typeof sources.$inferSelect[] = [];
  let queries: typeof discoveryQueries.$inferSelect[] = [];
  let reviews: typeof discoveryReviewItems.$inferSelect[] = [];
  let missed: typeof missedOpportunities.$inferSelect[] = [];
  let results: typeof refreshSourceResults.$inferSelect[] = [];
  if (hasDatabase()) {
    [sourceRows, queries, reviews, missed, results] = await Promise.all([
      getDb().select().from(sources),
      getDb().select().from(discoveryQueries).orderBy(desc(discoveryQueries.priority)),
      getDb().select().from(discoveryReviewItems).orderBy(desc(discoveryReviewItems.createdAt)).limit(200),
      getDb().select().from(missedOpportunities).orderBy(desc(missedOpportunities.submittedAt)).limit(200),
      getDb().select().from(refreshSourceResults).orderBy(desc(refreshSourceResults.createdAt)).limit(500),
    ]);
  }
  const health = new Map<string, { sourceKind: string; runs: number; discovered: number; inserted: number; errors: number; lastRunAt: Date | null }>();
  for (const row of results) {
    const current = health.get(row.sourceKind) ?? { sourceKind: row.sourceKind, runs: 0, discovered: 0, inserted: 0, errors: 0, lastRunAt: null };
    current.runs += 1;
    current.discovered += row.discoveredCount;
    current.inserted += row.insertedCount;
    current.errors += row.status === "failed" ? 1 : 0;
    if (!current.lastRunAt || row.createdAt > current.lastRunAt) current.lastRunAt = row.createdAt;
    health.set(row.sourceKind, current);
  }
  const pendingReview = reviews.filter((item) => item.status === "pending").length;
  const unresolvedMisses = missed.filter((item) => !item.resolvedAt).length;
  return <AppShell><PageHeader eyebrow="Discovery control" title="Measure and improve what the scanner can find." description="Manage bounded search queries, review uncertain candidates, report missed official pages, and inspect health by discovery channel." /><DiscoveryWorkspace queries={queries} reviewItems={reviews} missed={missed} kindHealth={[...health.values()].sort((a, b) => a.sourceKind.localeCompare(b.sourceKind))} metrics={{ monitoredSources: sourceRows.length, enabledSources: sourceRows.filter((source) => source.enabled).length, pendingReview, unresolvedMisses }} /></AppShell>;
}
