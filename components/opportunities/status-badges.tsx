import { Badge } from "@/components/ui/badge";
import type { ApplicationStatus, EligibilityConfidence, EligibilityStatus, FinalClassification } from "@/lib/domain";
import { cn } from "@/lib/utils";

export function ScoreBadge({ score }: { score: number }) {
  return <Badge className={cn("border-0 font-mono", score >= 10 ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : score >= 7 ? "bg-sky-500/15 text-sky-600 dark:text-sky-400" : score >= 4 ? "bg-amber-500/15 text-amber-700 dark:text-amber-400" : "bg-muted text-muted-foreground")}>{score >= 0 ? "+" : ""}{score}</Badge>;
}

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  const tone = status === "Offer" ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : ["Applying", "Assessment", "Interview"].includes(status) ? "bg-violet-500/15 text-violet-600 dark:text-violet-400" : status === "Applied" ? "bg-sky-500/15 text-sky-600 dark:text-sky-400" : ["Rejected", "Withdrawn", "Archived"].includes(status) ? "bg-muted text-muted-foreground" : "bg-amber-500/15 text-amber-700 dark:text-amber-400";
  return <Badge variant="secondary" className={cn("border-0", tone)}>{status}</Badge>;
}

export function EligibilityBadge({ status }: { status: EligibilityStatus }) {
  const tone = status === "Eligible" ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : status === "Likely eligible" ? "bg-sky-500/15 text-sky-600 dark:text-sky-400" : status === "Eligibility unclear" ? "bg-amber-500/15 text-amber-700 dark:text-amber-400" : "bg-destructive/15 text-destructive";
  return <Badge variant="secondary" className={cn("border-0", tone)}>{status}</Badge>;
}

export function ConfidenceBadge({ confidence }: { confidence: EligibilityConfidence }) {
  const tone = confidence === "High" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : confidence === "Medium" ? "bg-sky-500/10 text-sky-600 dark:text-sky-400" : "bg-amber-500/10 text-amber-700 dark:text-amber-400";
  return <Badge variant="secondary" className={cn("border-0", tone)}>{confidence} confidence</Badge>;
}

export function ClassificationBadge({ classification }: { classification: FinalClassification }) {
  const tone = classification === "APPLY NOW"
    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
    : classification === "APPLY SOON"
      ? "bg-sky-500/15 text-sky-600 dark:text-sky-400"
      : classification === "FUTURE WATCHLIST"
        ? "bg-violet-500/15 text-violet-600 dark:text-violet-400"
        : classification === "NEEDS VERIFICATION"
          ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
          : classification === "HIGH-VALUE BUT INELIGIBLE"
            ? "bg-orange-500/15 text-orange-700 dark:text-orange-400"
            : "bg-destructive/15 text-destructive";
  return <Badge variant="secondary" className={cn("border-0 whitespace-normal text-left", tone)}>{classification}</Badge>;
}
