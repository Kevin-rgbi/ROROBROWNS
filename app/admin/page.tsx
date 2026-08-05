import Link from "next/link";
import { AlertTriangle, ArrowRight, BrainCircuit, DatabaseZap, History, KeyRound, SearchCheck, Settings2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { RefreshButton } from "@/components/admin/refresh-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getDashboardData } from "@/lib/data/queries";
import { formatRefreshTimestamp } from "@/lib/refresh/status";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const data = await getDashboardData(true);
  const links = [
    { href: "/admin/resume", title: "Qwen resume review", description: "Review resume and tune the profile", icon: BrainCircuit },
    { href: "/admin/sources", title: "Monitored sources", description: `${data.stats.sources} enabled feeds`, icon: DatabaseZap },
    { href: "/admin/discovery", title: "Discovery control", description: "Queries, review, and missed coverage", icon: SearchCheck },
    { href: "/admin/keywords", title: "Search vocabulary", description: "Tune matching and exclusions", icon: KeyRound },
    { href: "/admin/refresh-runs", title: "Refresh history", description: `${data.runs.length} recent runs`, icon: History },
    { href: "/settings", title: "Notification settings", description: "Email and Discord delivery", icon: Settings2 },
  ];
  return <AppShell><PageHeader eyebrow="Administrator" title="Keep the monitor sharp." description="Manage source coverage, tune the search vocabulary, and inspect the health of each daily refresh." actions={<RefreshButton />} /><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{links.map(({ href, title, description, icon: Icon }) => <Link key={href} href={href}><Card className="h-full transition-colors hover:border-primary/50"><CardContent className="flex items-center gap-4 p-5"><span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="size-4" /></span><div className="min-w-0"><p className="font-medium">{title}</p><p className="text-xs text-muted-foreground">{description}</p></div><ArrowRight className="ml-auto size-4 text-muted-foreground" /></CardContent></Card></Link>)}</div><div className="mt-6 grid gap-6 xl:grid-cols-2"><Card><CardHeader><CardTitle>Recent refreshes</CardTitle><CardDescription>Latest ingestion activity and outcomes.</CardDescription></CardHeader><CardContent className="space-y-3">{data.runs.map((run) => <Link key={run.id} href="/admin/refresh-runs" className="flex items-center justify-between rounded-md border p-3 text-sm hover:bg-accent"><div><p className="font-medium">{run.trigger === "manual" ? "Manual refresh" : "Daily refresh"}</p><p className="text-xs text-muted-foreground">{formatRefreshTimestamp(run.startedAt)}</p></div><div className="text-right"><Badge variant={run.status === "completed" ? "default" : "secondary"}>{run.status.replaceAll("_", " ")}</Badge><p className="mt-1 font-mono text-xs text-muted-foreground">{run.opportunitiesFound} found</p></div></Link>)}{!data.runs.length && <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">No refresh runs yet.</p>}</CardContent></Card><Card><CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="size-4 text-amber-500" />Recent source failures</CardTitle><CardDescription>Errors are isolated so one source cannot stop a refresh.</CardDescription></CardHeader><CardContent className="space-y-3">{data.errors.map((error) => <div key={error.id} className="rounded-md border p-3"><div className="flex items-center justify-between"><p className="text-sm font-medium">{error.sourceName ?? "Refresh service"}</p><span className="font-mono text-[11px] text-muted-foreground">{error.code}</span></div><p className="mt-1 text-xs leading-5 text-muted-foreground">{error.message}</p></div>)}{!data.errors.length && <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">No recent source errors. Nice and quiet.</p>}</CardContent></Card></div></AppShell>;
}
