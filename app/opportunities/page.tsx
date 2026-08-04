import { Suspense } from "react";
import { Download, KeyRound, Microscope, Plus } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { OpportunityExplorer } from "@/components/opportunities/opportunity-explorer";
import { ClassYearProfileCard } from "@/components/opportunities/class-year-profile-card";
import { ManualOpportunityDialog } from "@/components/opportunities/manual-opportunity-dialog";
import { Button } from "@/components/ui/button";
import { getAdminSession } from "@/lib/auth";
import { getOpportunities } from "@/lib/data/queries";
import { getSearchProfile } from "@/lib/search-profile";
import { KeywordSearchDialog } from "@/components/opportunities/keyword-search-dialog";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function OpportunitiesPage() {
  const isAdmin = Boolean(await getAdminSession());
  const [opportunities, searchProfile] = await Promise.all([getOpportunities({ includePrivate: isAdmin, includeInactive: isAdmin }), getSearchProfile()]);
  return <AppShell><PageHeader eyebrow="Opportunity feed" title="Every lead, in one decision-ready view." description="Hard eligibility and student-feasibility gates run before scoring. Missing requirements stay in Needs verification." actions={<><Button asChild variant="outline"><Link href="/opportunities?type=Research&classification=all"><Microscope className="size-4" />Research</Link></Button><KeywordSearchDialog><Button variant="outline"><KeyRound className="size-4" />Keyword</Button></KeywordSearchDialog>{isAdmin && <><Button asChild variant="outline"><a href="/api/export/csv"><Download className="size-4" />Export CSV</a></Button><ManualOpportunityDialog><Button><Plus className="size-4" />Add manually</Button></ManualOpportunityDialog></>}</>} /><div className="mb-5"><ClassYearProfileCard profile={searchProfile} isAdmin={isAdmin} /></div><Suspense fallback={<div className="h-80 animate-pulse rounded-lg bg-muted" />}><OpportunityExplorer opportunities={opportunities} isAdmin={isAdmin} now={new Date().getTime()} /></Suspense></AppShell>;
}
