import { requireAdmin } from "@/lib/auth";
import { getOpportunities } from "@/lib/data/queries";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { ApplicationBoard } from "@/components/opportunities/application-board";

export const dynamic = "force-dynamic";

export default async function ApplicationsPage() {
  await requireAdmin();
  const opportunities = await getOpportunities({ includePrivate: true, includeInactive: true });
  return <AppShell><PageHeader eyebrow="Private workspace" title="Keep every application moving." description="A lightweight tracker for the roles you care about, from first review through offer." /><ApplicationBoard opportunities={opportunities} /></AppShell>;
}
