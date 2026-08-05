"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";
import { OpportunityTable } from "@/components/opportunities/opportunity-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import type { OpportunityView } from "@/lib/domain";
import { APPLICATION_STATUSES, CLASS_YEARS, ELIGIBILITY_STATUSES, FINAL_CLASSIFICATIONS, OPPORTUNITY_CATEGORIES, OPPORTUNITY_SUBTYPES, OPPORTUNITY_TYPES } from "@/lib/domain";

const PAGE_SIZE = 10;
const GRADUATION_YEARS = [2026, 2027, 2028, 2029, 2030, 2031];
const LOCATION_FILTERS = [
  ["all", "Any location"],
  ["nyc", "NYC"],
  ["Remote", "Remote"],
  ["Hybrid", "Hybrid"],
  ["other", "Other"],
] as const;

export function OpportunityExplorer({ opportunities, isAdmin, now }: { opportunities: OpportunityView[]; isAdmin: boolean; now: number }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [page, setPage] = useState(Number(searchParams.get("page") ?? 1));
  const [type, setType] = useState(searchParams.get("type") ?? "all");
  const [category, setCategory] = useState(searchParams.get("category") ?? "all");
  const [subtype, setSubtype] = useState(searchParams.get("subtype") ?? "all");
  const [locationFilter, setLocationFilter] = useState(searchParams.get("loc") ?? searchParams.get("location") ?? searchParams.get("remote") ?? "all");
  const [status, setStatus] = useState(searchParams.get("status") ?? "all");
  const [score, setScore] = useState(searchParams.get("score") ?? "-100");
  const [classification, setClassification] = useState(searchParams.get("classification") ?? "APPLY NOW");
  const [eligibility, setEligibility] = useState(searchParams.get("eligibility") ?? "all");
  const [classYear, setClassYear] = useState(searchParams.get("classYear") ?? "all");
  const [graduationYear, setGraduationYear] = useState(searchParams.get("gradYear") ?? "all");
  const [sort, setSort] = useState(searchParams.get("sort") ?? "score");
  const [company, setCompany] = useState(searchParams.get("company") ?? "all");
  const [semester, setSemester] = useState(searchParams.get("semester") ?? "all");
  const [programYear, setProgramYear] = useState(searchParams.get("year") ?? "all");
  const [paid, setPaid] = useState(searchParams.get("paid") ?? "all");
  const [active, setActive] = useState(searchParams.get("active") ?? "active");
  const [gpa, setGpa] = useState(searchParams.get("gpa") ?? "all");
  const [deadline, setDeadline] = useState(searchParams.get("deadline") ?? "all");
  const [discovered, setDiscovered] = useState(searchParams.get("discovered") ?? "all");

  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      if (search) params.set("q", search);
      if (page > 1) params.set("page", String(page));
      if (type !== "all") params.set("type", type);
      if (category !== "all") params.set("category", category);
      if (subtype !== "all") params.set("subtype", subtype);
      if (locationFilter !== "all") params.set("loc", locationFilter);
      if (status !== "all") params.set("status", status);
      if (score !== "-100") params.set("score", score);
      if (classification !== "APPLY NOW") params.set("classification", classification);
      if (eligibility !== "all") params.set("eligibility", eligibility);
      if (classYear !== "all") params.set("classYear", classYear);
      if (graduationYear !== "all") params.set("gradYear", graduationYear);
      if (sort !== "score") params.set("sort", sort);
      if (company !== "all") params.set("company", company);
      if (semester !== "all") params.set("semester", semester);
      if (programYear !== "all") params.set("year", programYear);
      if (paid !== "all") params.set("paid", paid);
      if (active !== "active") params.set("active", active);
      if (gpa !== "all") params.set("gpa", gpa);
      if (deadline !== "all") params.set("deadline", deadline);
      if (discovered !== "all") params.set("discovered", discovered);
      router.replace(`/opportunities${params.size ? `?${params}` : ""}`, { scroll: false });
    }, 300);
    return () => clearTimeout(timer);
  }, [active, category, classYear, classification, company, deadline, discovered, eligibility, gpa, graduationYear, locationFilter, page, paid, programYear, router, score, search, semester, sort, status, subtype, type]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return opportunities
      .filter((item) => !q || `${item.company} ${item.position} ${item.location} ${item.requiredMajor ?? ""}`.toLowerCase().includes(q))
      .filter((item) => type === "all" || item.opportunityType === type)
      .filter((item) => category === "all" || item.category === category)
      .filter((item) => subtype === "all" || item.subtype === subtype)
      .filter((item) => matchesLocationFilter(item, locationFilter))
      .filter((item) => !isAdmin || status === "all" || item.applicationStatus === status)
      .filter((item) => item.matchScore >= Number(score))
      .filter((item) => classification === "all" || item.finalClassification === classification)
      .filter((item) => eligibility === "all" || (eligibility === "eligible-likely" ? ["Eligible", "Likely eligible"].includes(item.eligibilityStatus) : eligibility === "review" ? item.eligibilityStatus === "Eligibility unclear" : item.eligibilityStatus === eligibility))
      .filter((item) => classYear === "all" || item.eligibleClassYears.includes(classYear as OpportunityView["eligibleClassYears"][number]))
      .filter((item) => graduationYear === "all" || item.requiredGraduationYear?.includes(graduationYear))
      .filter((item) => company === "all" || item.company === company)
      .filter((item) => semester === "all" || item.semester === semester)
      .filter((item) => programYear === "all" || item.programYear === Number(programYear))
      .filter((item) => paid === "all" || (paid === "paid" ? item.paid === true : paid === "unpaid" ? item.paid === false : item.paid === null || item.paid === undefined))
      .filter((item) => !isAdmin || active === "all" || item.isActive === (active === "active"))
      .filter((item) => gpa === "all" || (gpa === "none" ? item.minimumGpa === null || item.minimumGpa === undefined : item.minimumGpa !== null && item.minimumGpa !== undefined && item.minimumGpa <= Number(gpa)))
      .filter((item) => deadline === "all" || (deadline === "unknown" ? !item.deadline : deadline === "rolling" ? !item.deadline && /rolling/i.test(item.description) : item.deadline && item.deadline.getTime() >= now && item.deadline.getTime() <= now + Number(deadline) * 86_400_000))
      .filter((item) => discovered === "all" || item.dateDiscovered.getTime() >= now - Number(discovered) * 86_400_000)
      .sort((a, b) => sort === "newest" ? b.dateDiscovered.getTime() - a.dateDiscovered.getTime() : sort === "deadline" ? (a.deadline?.getTime() ?? Infinity) - (b.deadline?.getTime() ?? Infinity) : sort === "company" ? a.company.localeCompare(b.company) : b.matchScore - a.matchScore);
  }, [active, category, classYear, classification, company, deadline, discovered, eligibility, gpa, graduationYear, isAdmin, locationFilter, now, opportunities, paid, programYear, score, search, semester, sort, status, subtype, type]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const clear = () => { setSearch(""); setType("all"); setCategory("all"); setSubtype("all"); setLocationFilter("all"); setStatus("all"); setScore("-100"); setClassification("APPLY NOW"); setEligibility("all"); setClassYear("all"); setGraduationYear("all"); setSort("score"); setCompany("all"); setSemester("all"); setProgramYear("all"); setPaid("all"); setActive("active"); setGpa("all"); setDeadline("all"); setDiscovered("all"); setPage(1); };
  const companies = [...new Set(opportunities.map((item) => item.company))].sort();
  const semesters = [...new Set(opportunities.map((item) => item.semester).filter((value): value is string => Boolean(value)))].sort();
  const years = [...new Set(opportunities.map((item) => item.programYear).filter((value): value is number => Boolean(value)))].sort();
  const advancedCount = [category, subtype, company, programYear, gpa, discovered].filter((value) => value !== "all").length + (active !== "active" ? 1 : 0) + (score !== "-100" ? 1 : 0);

  return (
    <div className="space-y-4">
      <Card><CardContent className="p-4"><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(240px,1.4fr)_repeat(8,minmax(120px,0.7fr))_auto]">
        <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} className="pl-9" placeholder="Search company, role, subject…" aria-label="Search opportunities" /></div>
        <Select value={classification} onValueChange={(value) => { setClassification(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue placeholder="Decision" /></SelectTrigger><SelectContent>{FINAL_CLASSIFICATIONS.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}<SelectItem value="all">ALL DECISIONS</SelectItem></SelectContent></Select>
        <Select value={eligibility} onValueChange={(value) => { setEligibility(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue placeholder="Eligibility" /></SelectTrigger><SelectContent><SelectItem value="all">All eligibility</SelectItem><SelectItem value="eligible-likely">Eligible + likely</SelectItem>{ELIGIBILITY_STATUSES.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}<SelectItem value="review">Needs review</SelectItem></SelectContent></Select>
        <Select value={classYear} onValueChange={(value) => { setClassYear(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue placeholder="Class year" /></SelectTrigger><SelectContent><SelectItem value="all">Any class year</SelectItem>{CLASS_YEARS.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select>
        <Select value={graduationYear} onValueChange={(value) => { setGraduationYear(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue placeholder="Graduation" /></SelectTrigger><SelectContent><SelectItem value="all">Any grad year</SelectItem>{GRADUATION_YEARS.map((value) => <SelectItem key={value} value={String(value)}>{value}</SelectItem>)}</SelectContent></Select>
        <Select value={type} onValueChange={(value) => { setType(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue placeholder="Type" /></SelectTrigger><SelectContent><SelectItem value="all">All types</SelectItem>{OPPORTUNITY_TYPES.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select>
        <Select value={semester} onValueChange={(value) => { setSemester(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue placeholder="Term" /></SelectTrigger><SelectContent><SelectItem value="all">All terms</SelectItem>{semesters.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select>
        <Select value={locationFilter} onValueChange={(value) => { setLocationFilter(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue placeholder="Location" /></SelectTrigger><SelectContent>{LOCATION_FILTERS.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>
        <Select value={paid} onValueChange={(value) => { setPaid(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue placeholder="Compensation" /></SelectTrigger><SelectContent><SelectItem value="all">Any pay status</SelectItem><SelectItem value="paid">Paid</SelectItem><SelectItem value="unpaid">Unpaid</SelectItem><SelectItem value="unknown">Unknown</SelectItem></SelectContent></Select>
        <Select value={deadline} onValueChange={(value) => { setDeadline(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue placeholder="Deadline" /></SelectTrigger><SelectContent><SelectItem value="all">Any deadline</SelectItem><SelectItem value="7">This week</SelectItem><SelectItem value="30">This month</SelectItem><SelectItem value="rolling">Rolling</SelectItem><SelectItem value="unknown">Unknown</SelectItem></SelectContent></Select>
        {isAdmin ? <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue placeholder="Status" /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{APPLICATION_STATUSES.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select> : <div className="hidden xl:block" />}
        <Select value={sort} onValueChange={(value) => setSort(value)}><SelectTrigger className="w-full"><SelectValue placeholder="Sort" /></SelectTrigger><SelectContent><SelectItem value="score">Highest match</SelectItem><SelectItem value="newest">Newest discovered</SelectItem><SelectItem value="deadline">Nearest deadline</SelectItem><SelectItem value="company">Company name</SelectItem></SelectContent></Select>
        <Sheet><SheetTrigger asChild><Button variant="outline"><SlidersHorizontal className="size-4" />More{advancedCount ? ` (${advancedCount})` : ""}</Button></SheetTrigger><SheetContent className="overflow-y-auto"><SheetHeader><SheetTitle>Advanced filters</SheetTitle><SheetDescription>Narrow by program period, dates, requirements, and record state.</SheetDescription></SheetHeader><div className="space-y-5 px-4 pb-6">
          <div className="space-y-2"><Label>Opportunity category</Label><Select value={category} onValueChange={(value) => { setCategory(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All categories</SelectItem>{OPPORTUNITY_CATEGORIES.map((value) => <SelectItem key={value} value={value}>{value.replaceAll("_", " ")}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label>Opportunity subtype</Label><Select value={subtype} onValueChange={(value) => { setSubtype(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All subtypes</SelectItem>{OPPORTUNITY_SUBTYPES.map((value) => <SelectItem key={value} value={value}>{value.replaceAll("_", " ")}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label>Company</Label><Select value={company} onValueChange={(value) => { setCompany(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All companies</SelectItem>{companies.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label>Program year</Label><Select value={programYear} onValueChange={(value) => { setProgramYear(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All years</SelectItem>{years.map((value) => <SelectItem key={value} value={String(value)}>{value}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label>Minimum score</Label><Select value={score} onValueChange={(value) => { setScore(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue placeholder="Minimum score" /></SelectTrigger><SelectContent>{[-100, 0, 4, 7, 10, 13].map((value) => <SelectItem key={value} value={String(value)}>{value === -100 ? "Any score" : `Score ${value}+`}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label>Date discovered</Label><Select value={discovered} onValueChange={(value) => { setDiscovered(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Any date</SelectItem><SelectItem value="1">Today</SelectItem><SelectItem value="7">Last 7 days</SelectItem><SelectItem value="30">Last 30 days</SelectItem></SelectContent></Select></div>
          <div className="space-y-2"><Label>GPA requirement</Label><Select value={gpa} onValueChange={(value) => { setGpa(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Any requirement</SelectItem><SelectItem value="none">No GPA listed</SelectItem><SelectItem value="3">3.0 or lower</SelectItem><SelectItem value="3.5">3.5 or lower</SelectItem></SelectContent></Select></div>
          {isAdmin && <div className="space-y-2"><Label>Record state</Label><Select value={active} onValueChange={(value) => { setActive(value); setPage(1); }}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Active only</SelectItem><SelectItem value="inactive">Inactive only</SelectItem><SelectItem value="all">Active and inactive</SelectItem></SelectContent></Select></div>}
          <Button variant="outline" className="w-full" onClick={clear}><X className="size-4" />Clear all filters</Button>
        </div></SheetContent></Sheet>
        <Button variant="ghost" size="icon" onClick={clear} aria-label="Clear filters"><X className="size-4" /></Button>
      </div></CardContent></Card>
      <div className="flex items-center justify-between"><p className="flex items-center gap-2 text-sm text-muted-foreground"><SlidersHorizontal className="size-4" />{filtered.length} match{filtered.length === 1 ? "" : "es"}</p><p className="text-xs text-muted-foreground">Filters are saved in the URL</p></div>
      <OpportunityTable opportunities={visible} showStatus={isAdmin} isAdmin={isAdmin} emptyTitle={classification === "APPLY NOW" ? "No fully verified Apply Now opportunities yet" : `No ${classification === "all" ? "matching" : classification.toLowerCase()} opportunities found`} emptyDescription={classification === "APPLY NOW" ? "Use Needs verification to review promising listings with missing graduation, schedule, location, or work-authorization facts." : "Adjust the decision or search filters to review another section."} />
      <div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">Page {currentPage} of {pages}</p><div className="flex gap-2"><Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}><ChevronLeft className="size-4" />Previous</Button><Button variant="outline" size="sm" disabled={currentPage >= pages} onClick={() => setPage((value) => Math.min(pages, value + 1))}>Next<ChevronRight className="size-4" /></Button></div></div>
    </div>
  );
}

function matchesLocationFilter(item: OpportunityView, filter: string) {
  if (filter === "all") return true;
  const location = (item.location ?? "").toLowerCase();
  const isNyc = /\b(nyc|new york|manhattan|brooklyn|queens|bronx|staten island|jersey city)\b/.test(location);
  if (filter === "nyc") return isNyc;
  if (filter === "other") return !isNyc && item.remoteStatus !== "Remote" && item.remoteStatus !== "Hybrid";
  return item.remoteStatus === filter;
}
