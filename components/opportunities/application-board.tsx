import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ApplicationStatusBadge, ScoreBadge } from "@/components/opportunities/status-badges";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { OpportunityView, ApplicationStatus } from "@/lib/domain";

const columns: Array<{ title: string; statuses: ApplicationStatus[] }> = [
  { title: "Considering", statuses: ["Interested"] }, { title: "In progress", statuses: ["Applying", "Assessment"] },
  { title: "Submitted", statuses: ["Applied"] }, { title: "Interviewing", statuses: ["Interview", "Offer"] },
];

export function ApplicationBoard({ opportunities }: { opportunities: OpportunityView[] }) {
  return <div className="grid gap-4 xl:grid-cols-4">{columns.map((column) => { const items = opportunities.filter((item) => column.statuses.includes(item.applicationStatus)); return <Card key={column.title} className="h-fit"><CardHeader><div className="flex items-center justify-between"><CardTitle className="text-base">{column.title}</CardTitle><span className="font-mono text-xs text-muted-foreground">{items.length}</span></div><CardDescription>{column.statuses.join(" · ")}</CardDescription></CardHeader><CardContent className="space-y-3">{items.map((item) => <Link key={item.id} href={`/opportunities/${item.id}`} className="block rounded-lg border bg-background p-4 transition-colors hover:border-primary/50"><div className="flex items-start justify-between gap-2"><p className="text-sm font-medium leading-5">{item.position}</p><ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" /></div><p className="mt-1 text-xs text-muted-foreground">{item.company}</p><div className="mt-3 flex items-center justify-between"><ApplicationStatusBadge status={item.applicationStatus} /><ScoreBadge score={item.matchScore} /></div></Link>)}{!items.length && <div className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground">No applications here yet.</div>}</CardContent></Card>; })}</div>;
}
