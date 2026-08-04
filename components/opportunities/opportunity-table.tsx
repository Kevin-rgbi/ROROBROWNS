import Link from "next/link";
import { AlertTriangle, CalendarClock, MapPin } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ApplicationStatusBadge, ClassificationBadge, EligibilityBadge, ScoreBadge } from "@/components/opportunities/status-badges";
import { OpportunityQuickActions } from "@/components/opportunities/opportunity-quick-actions";
import { formatClassYears } from "@/lib/eligibility";
import type { OpportunityView } from "@/lib/domain";

const formatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

export function OpportunityTable({ opportunities, showStatus = false, showRank = false, showApplyLabel = false, isAdmin = false, emptyTitle = "No opportunities found", emptyDescription = "Adjust the filters or add a monitored source." }: { opportunities: OpportunityView[]; showStatus?: boolean; showRank?: boolean; showApplyLabel?: boolean; isAdmin?: boolean; emptyTitle?: string; emptyDescription?: string }) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table className={`md:min-w-[720px] lg:min-w-[980px] xl:min-w-[1280px] 2xl:min-w-[1420px] ${showApplyLabel ? "xl:table-fixed" : ""}`}>
        <TableHeader><TableRow>{showRank && <TableHead className="w-12">#</TableHead>}<TableHead className="w-[240px] min-w-[240px] whitespace-normal md:w-[280px] md:min-w-[280px]">Company &amp; opportunity</TableHead><TableHead className="hidden w-52 md:table-cell">Decision</TableHead><TableHead className="hidden w-36 lg:table-cell">Class years</TableHead><TableHead className="hidden w-44 xl:table-cell">Location</TableHead><TableHead className="hidden w-28 xl:table-cell">Term</TableHead><TableHead className="hidden w-28 lg:table-cell">Deadline</TableHead>{showStatus && <TableHead className="hidden w-28 2xl:table-cell">Status</TableHead>}<TableHead className="w-20">Match</TableHead><TableHead className={isAdmin ? "w-44" : "w-24"}><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
        <TableBody>
          {opportunities.map((item, index) => (
            <TableRow key={item.id}>
              {showRank && <TableCell className="font-mono text-sm text-muted-foreground">{index + 1}</TableCell>}
              <TableCell className="w-[240px] min-w-[240px] max-w-[320px] whitespace-normal md:w-[280px] md:min-w-[280px]"><Link href={`/opportunities/${item.id}`} title={item.position} className="line-clamp-2 break-words font-medium leading-5 hover:text-primary">{item.position}</Link><p className="mt-1 break-words text-xs font-medium leading-4 text-muted-foreground" title={item.company}>{item.company}</p><div className="mt-2 flex flex-wrap gap-1 md:hidden"><ClassificationBadge classification={item.finalClassification} /><EligibilityBadge status={item.eligibilityStatus} /><Badge variant="outline">{item.eligibleClassYears.length ? formatClassYears(item.eligibleClassYears) : "Years unclear"}</Badge></div><p className="mt-1 flex items-center gap-1 whitespace-normal text-xs text-muted-foreground xl:hidden"><MapPin className="size-3 shrink-0" />{item.location}</p></TableCell>
              <TableCell className="hidden whitespace-normal md:table-cell"><div className="space-y-1"><ClassificationBadge classification={item.finalClassification} /><p className="line-clamp-2 text-xs text-muted-foreground">{item.conciseReason}</p>{item.dateWarnings.length > 0 && <p className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400"><AlertTriangle className="size-3" />Date warning</p>}</div></TableCell>
              <TableCell className="hidden lg:table-cell"><span className="text-sm">{item.eligibleClassYears.length ? formatClassYears(item.eligibleClassYears) : "Not specified"}</span><p className="mt-1 text-xs text-muted-foreground">Grad {item.requiredGraduationYear ?? "not specified"}</p></TableCell>
              <TableCell className="hidden xl:table-cell"><p className="flex items-center gap-1 text-sm"><MapPin className="size-3.5 text-muted-foreground" />{item.location}</p><Badge variant="outline" className="mt-2">{item.remoteStatus}</Badge></TableCell>
              <TableCell className="hidden xl:table-cell"><div className="flex flex-wrap gap-1"><Badge variant="outline">{item.opportunityType}</Badge>{item.semester && <Badge variant="secondary">{item.semester}</Badge>}</div></TableCell>
              <TableCell className="hidden lg:table-cell"><span className="flex items-center gap-1.5 text-sm"><CalendarClock className="size-3.5 text-muted-foreground" />{item.deadline ? formatter.format(item.deadline) : "Not listed"}</span></TableCell>
              {showStatus && <TableCell className="hidden 2xl:table-cell"><ApplicationStatusBadge status={item.applicationStatus} /></TableCell>}
              <TableCell><ScoreBadge score={item.matchScore} /></TableCell>
              <TableCell><OpportunityQuickActions id={item.id} position={item.position} applyUrl={item.applyUrl} finalClassification={item.finalClassification} duplicateApplicationStatus={item.duplicateApplicationStatus} isAdmin={isAdmin} showApplyLabel={showApplyLabel} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!opportunities.length && <div className="grid min-h-44 place-items-center px-6 text-center"><div><p className="font-medium">{emptyTitle}</p><p className="mt-1 text-sm text-muted-foreground">{emptyDescription}</p></div></div>}
    </div>
  );
}
