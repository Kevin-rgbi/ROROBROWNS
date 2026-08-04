import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowUpRight, Building2, Calendar, CheckCircle2, FileText, GraduationCap, MapPin, Radio } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { OpportunityAdminEditor } from "@/components/opportunities/opportunity-admin-editor";
import { ClassificationBadge, ConfidenceBadge, EligibilityBadge, ScoreBadge } from "@/components/opportunities/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { getAdminSession } from "@/lib/auth";
import { getOpportunity } from "@/lib/data/queries";
import type { OpportunityView } from "@/lib/domain";
import { formatClassYears } from "@/lib/eligibility";
import { cleanText } from "@/lib/normalization/parsers";

export const dynamic = "force-dynamic";
const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

export default async function OpportunityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const isAdmin = Boolean(await getAdminSession());
  const item = await getOpportunity(id, isAdmin);
  if (!item) notFound();
  const facts = [
    [MapPin, "Location", item.location ?? "Unspecified"], [Calendar, "Deadline", item.deadline ? date.format(item.deadline) : "Not listed"],
    [GraduationCap, "Graduation year", item.requiredGraduationYear ?? "Not specified"], [Building2, "Major", item.requiredMajor ?? "Multiple / not specified"],
  ] as const;
  const sections = extractStructuredSections(item);
  return (
    <AppShell>
      <Button asChild variant="ghost" className="mb-5 -ml-3"><Link href="/opportunities"><ArrowLeft className="size-4" />Back to opportunities</Link></Button>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <div>
            <div className="flex flex-wrap gap-2"><ClassificationBadge classification={item.finalClassification} /><Badge variant="outline">{item.opportunityType}</Badge>{item.semester && <Badge variant="secondary">{item.semester}</Badge>}<EligibilityBadge status={item.eligibilityStatus} /><ScoreBadge score={item.matchScore} /></div>
            <h1 className="mt-4 text-balance text-3xl font-semibold tracking-tight md:text-4xl">{item.position}</h1>
            <p className="mt-2 text-lg text-muted-foreground">{item.company}</p>
            <div className="mt-5 flex flex-wrap gap-3"><Button asChild size="lg" variant={item.finalClassification === "APPLY NOW" ? "default" : "outline"}><a href={item.applyUrl} target="_blank" rel="noopener noreferrer">{item.finalClassification === "APPLY NOW" ? "Apply now" : "Review official posting"}<ArrowUpRight className="size-4" /></a></Button><Button asChild size="lg" variant="outline"><a href={item.sourceUrl} target="_blank" rel="noopener noreferrer"><Radio className="size-4" />View source</a></Button></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">{facts.map(([Icon, label, value]) => <Card key={label}><CardContent className="flex gap-3 p-4"><span className="grid size-9 shrink-0 place-items-center rounded-md bg-muted"><Icon className="size-4" /></span><div><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-sm font-medium">{value}</p></div></CardContent></Card>)}</div>
          {item.dateWarnings.length > 0 && <Card className="border-amber-500/40 bg-amber-500/5"><CardContent className="flex gap-3 p-4 text-sm"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" /><div><p className="font-medium">Confirm dates on the employer page</p><ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">{item.dateWarnings.map((warning) => <li key={warning}>{warning}</li>)}</ul></div></CardContent></Card>}
          {item.manualReviewNeeded && item.manualReviewReason && <Card className="border-amber-500/40 bg-amber-500/5"><CardContent className="flex gap-3 p-4 text-sm"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" /><div><p className="font-medium">Graduation requirement needs manual review</p><p className="mt-1 text-muted-foreground">{item.manualReviewReason}</p></div></CardContent></Card>}
          <Card><CardHeader><CardTitle>Final decision</CardTitle><CardDescription>The application list is gated by eligibility, 2029 graduation compatibility, and student feasibility.</CardDescription></CardHeader><CardContent className="space-y-5"><div className="flex flex-wrap items-center gap-3"><ClassificationBadge classification={item.finalClassification} /><p className="text-sm text-muted-foreground">{item.conciseReason}</p></div><div className="grid gap-3 sm:grid-cols-2"><DecisionFact label="Technical eligibility" value={item.technicalEligibility} /><DecisionFact label="Graduation-year eligibility" value={item.graduationYearEligibility} /><DecisionFact label="Student feasibility" value={item.studentFeasibility} /><DecisionFact label="Can remain enrolled full-time" value={item.canRemainEnrolledFullTime === null ? "Needs verification" : item.canRemainEnrolledFullTime ? "Yes" : "No"} /></div><Separator /><div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Recommended next action</p><p className="mt-2 text-sm leading-6">{item.recommendedNextAction}</p></div>{item.missingInformation.length > 0 && <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Missing information</p><div className="mt-2 flex flex-wrap gap-2">{item.missingInformation.map((value) => <Badge key={value} variant="outline">{value}</Badge>)}</div></div>}</CardContent></Card>
          <Card><CardHeader><CardTitle>Summary</CardTitle><CardDescription>{item.shortDescription || "No summary was published."}</CardDescription></CardHeader></Card>
          <StructuredListCard title="What you will do" items={sections.work} fallback="Responsibilities were not clearly separated in the source posting." />
          <StructuredListCard title="Required qualifications" items={sections.required} fallback="Required qualifications were not clearly separated in the source posting. Review the raw posting before applying." />
          <StructuredListCard title="Preferred qualifications" items={sections.preferred} fallback="Preferred qualifications were not clearly separated in the source posting." />
          <Card><CardHeader><CardTitle>Eligibility</CardTitle><CardDescription>Hard requirements are evaluated before relevance scoring.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="flex flex-wrap gap-2"><EligibilityBadge status={item.eligibilityStatus} /><ConfidenceBadge confidence={item.eligibilityConfidence} /><Badge variant="outline">Class years: {item.eligibleClassYears.length ? formatClassYears(item.eligibleClassYears) : "Not specified"}</Badge><Badge variant="outline">Grad years: {item.requiredGraduationYear ?? "Not specified"}</Badge><Badge variant="outline">GPA {item.minimumGpa ?? "not listed"}</Badge></div><Separator /><ul className="space-y-2 text-sm leading-6 text-muted-foreground">{(item.eligibilityReasons.length ? item.eligibilityReasons : [item.eligibility || "No detailed eligibility was published."]).map((reason) => <li key={reason} className="flex gap-2"><CheckCircle2 className="mt-1 size-3.5 shrink-0 text-primary" />{reason}</li>)}</ul></CardContent></Card>
          <StructuredListCard title="Compensation" items={sections.compensation} fallback={item.paid === null || item.paid === undefined ? "Compensation not listed." : item.paid ? "Paid opportunity." : "Unpaid opportunity."} />
          <Card><CardHeader><CardTitle>Important dates</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2"><DecisionFact label="Term" value={item.semester ?? "Not specified"} /><DecisionFact label="Application opens" value={item.expectedApplicationOpenDate ? date.format(item.expectedApplicationOpenDate) : "Not listed"} /><DecisionFact label="Deadline" value={item.deadline ? date.format(item.deadline) : "Not listed"} /><DecisionFact label="Expected start" value={item.expectedStartDate ? date.format(item.expectedStartDate) : "Not listed"} /><DecisionFact label="Expected end" value={item.expectedEndDate ? date.format(item.expectedEndDate) : "Not listed"} /><DecisionFact label="Posted" value={item.datePosted ? date.format(item.datePosted) : "Not listed"} /><DecisionFact label="Last checked" value={date.format(item.lastVerified)} /></CardContent></Card>
          <Card><CardHeader><CardTitle>Program logistics and requirements</CardTitle><CardDescription>Unknown values stay unknown until confirmed in the official posting.</CardDescription></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2"><DecisionFact label="Program type" value={item.employmentType ?? item.opportunityType ?? "Not listed"} /><DecisionFact label="Work arrangement" value={item.remoteStatus ?? "Unspecified"} /><DecisionFact label="Duration" value={item.programDuration ?? "Not listed"} /><DecisionFact label="Hours per week" value={item.hoursPerWeek === null ? "Not listed" : String(item.hoursPerWeek)} /><DecisionFact label="On-site days per week" value={item.onSiteDaysPerWeek === null ? "Not listed" : String(item.onSiteDaysPerWeek)} /><DecisionFact label="Compensation" value={item.compensation ?? (item.paid === true ? "Paid; amount not listed" : item.paid === false ? "Unpaid" : "Not listed")} /><DecisionFact label="Housing / relocation" value={item.housingOrRelocationSupport ?? "Not listed"} /><DecisionFact label="Required degree" value={item.requiredDegree ?? "Not listed"} /><DecisionFact label="Required academic year" value={item.requiredAcademicYear ?? "Not listed"} /><DecisionFact label="Accepted graduation years" value={item.acceptedGraduationYears.length ? item.acceptedGraduationYears.join(", ") : "Not listed"} /><DecisionFact label="Work authorization" value={item.workAuthorizationRequirements ?? "Not listed"} /><DecisionFact label="Security clearance" value={item.securityClearanceRequirements ?? "Not listed"} /></CardContent></Card>
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><FileText className="size-4" />Raw posting</CardTitle><CardDescription>Original source text is kept for audit, collapsed to keep the page scannable.</CardDescription></CardHeader><CardContent><details className="rounded-md border p-4"><summary className="cursor-pointer text-sm font-medium">View full source text</summary><div className="prose prose-sm mt-4 max-w-none text-foreground dark:prose-invert" dangerouslySetInnerHTML={{ __html: item.description }} /></details></CardContent></Card>
        </div>
        <aside className="space-y-6">
          <Card><CardHeader><CardTitle>Why this score</CardTitle><CardDescription>Eligibility gates are applied before fit points.</CardDescription></CardHeader><CardContent className="space-y-3">{item.scoreReasons.map((reason) => <div key={`${reason.code}-${reason.label}`} className="flex items-start justify-between gap-3 text-sm"><span className="text-muted-foreground">{reason.label}</span><span className={reason.points > 0 ? "font-mono text-emerald-500" : reason.points < 0 ? "font-mono text-destructive" : "font-mono text-muted-foreground"}>{reason.points > 0 ? "+" : ""}{reason.points}</span></div>)}<Separator /><div className="flex items-center justify-between font-medium"><span>Total match</span><ScoreBadge score={item.matchScore} /></div></CardContent></Card>
          <Card><CardHeader><CardTitle>Verification</CardTitle><CardDescription>URL access is not the same as an open application.</CardDescription></CardHeader><CardContent className="space-y-3 text-sm"><div className="flex justify-between gap-4"><span className="text-muted-foreground">Posting status</span><span>{item.verificationStatus}</span></div><div className="flex justify-between gap-4"><span className="text-muted-foreground">Duplicate application check</span><span className="text-right">{item.duplicateApplicationStatus}</span></div><div className="flex justify-between gap-4"><span className="text-muted-foreground">Confidence</span><span>{item.verificationConfidence}</span></div><div className="flex justify-between gap-4"><span className="text-muted-foreground">Last checked</span><span>{date.format(item.lastVerified)}</span></div><div className="flex justify-between gap-4"><span className="text-muted-foreground">Source</span><span className="text-right">{item.sourceName}</span></div></CardContent></Card>
          {isAdmin && <OpportunityAdminEditor id={item.id} initialStatus={item.applicationStatus} initialNotes={item.privateNotes} isActive={item.isActive} />}
        </aside>
      </div>
    </AppShell>
  );
}

function DecisionFact({ label, value }: { label: string; value: string }) {
  return <div className="rounded-md border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-sm font-medium leading-5">{value}</p></div>;
}

function StructuredListCard({ title, items, fallback }: { title: string; items: string[]; fallback: string }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>{items.length ? <ul className="space-y-2 text-sm leading-6 text-muted-foreground">{items.map((item) => <li key={item} className="flex gap-2"><CheckCircle2 className="mt-1 size-3.5 shrink-0 text-primary" />{item}</li>)}</ul> : <p className="text-sm text-muted-foreground">{fallback}</p>}</CardContent>
    </Card>
  );
}

function extractStructuredSections(item: OpportunityView) {
  const text = cleanText(item.description);
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).map((sentence) => sentence.trim()).filter((sentence) => sentence.length > 24);
  const pick = (patterns: RegExp[], limit: number) => sentences.filter((sentence) => patterns.some((pattern) => pattern.test(sentence))).slice(0, limit);
  return {
    work: pick([/\byou will\b/i, /\bresponsibilit/i, /\bbuild\b/i, /\bdevelop\b/i, /\bdesign\b/i, /\bimplement\b/i, /\bcontribute\b/i, /\bcollaborate\b/i], 5),
    required: pick([/\brequired\b/i, /\bmust\b/i, /\bminimum\b/i, /\bcurrently enrolled\b/i, /\bwork authorization\b/i, /\bcitizenship\b/i, /\bgraduat/i, /\bGPA\b/i], 6),
    preferred: pick([/\bpreferred\b/i, /\bnice to have\b/i, /\bbonus\b/i, /\bplus\b/i, /\bexperience with\b/i, /\bfamiliarity\b/i], 5),
    compensation: item.paid === true ? ["Paid opportunity."] : item.paid === false ? ["Unpaid opportunity."] : pick([/\bpaid\b/i, /\bstipend\b/i, /\bsalary\b/i, /\bcompensation\b/i, /\bper hour\b/i], 3),
  };
}
