import { desc } from "drizzle-orm";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { SourceManager } from "@/components/admin/source-manager";
import { getDb, hasDatabase } from "@/lib/db";
import { sources } from "@/lib/db/schema";

export const dynamic = "force-dynamic";
export default async function SourcesPage() {
  const rows = hasDatabase() ? await getDb().select().from(sources).orderBy(desc(sources.priority)) : [];
  return <AppShell><PageHeader eyebrow="Source coverage" title="Monitor the right places, respectfully." description="Sources use official APIs where available. Custom URLs are validated against private-network access and fetched with conservative limits." /><SourceManager sources={rows} /></AppShell>;
}
