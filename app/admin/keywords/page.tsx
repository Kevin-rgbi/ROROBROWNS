import { asc } from "drizzle-orm";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { KeywordManager } from "@/components/admin/keyword-manager";
import { getDb, hasDatabase } from "@/lib/db";
import { keywords } from "@/lib/db/schema";

export const dynamic = "force-dynamic";
export default async function KeywordsPage() {
  const rows = hasDatabase() ? await getDb().select().from(keywords).orderBy(asc(keywords.category), asc(keywords.value)) : [];
  return <AppShell><PageHeader eyebrow="Search vocabulary" title="Tune what counts as signal." description="The default profile covers software, AI, engineering, health technology, research, product, and startups. Add terms here without changing code." /><KeywordManager keywords={rows} /></AppShell>;
}
