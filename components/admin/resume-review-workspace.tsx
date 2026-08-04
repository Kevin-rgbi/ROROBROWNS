"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { CheckCircle2, FileCheck2, FileSearch, FileUp, LoaderCircle, Save, ShieldCheck, Sparkles } from "lucide-react";
import { MessageResponse } from "@/components/ai-elements/message";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { ResumeReview } from "@/lib/ai/resume-schema";
import { CLASS_YEARS, type ClassYear, type SearchProfileValues } from "@/lib/domain";

type ReviewResult = { review: ResumeReview; reviewId?: string; model: string };
type ExtractedResume = { fileName: string; kind: "pdf" | "docx" | "txt"; pages?: number; characters: number };
type ListField = keyof Pick<SearchProfileValues, "locationPreferences" | "targetTerms" | "targetRoles" | "interests" | "skills" | "experienceHighlights" | "opportunityTypes">;

const listFields: Array<{ key: ListField; label: string; placeholder: string }> = [
  { key: "targetRoles", label: "Target roles", placeholder: "Software Engineering Intern, Research Assistant" },
  { key: "interests", label: "Interests", placeholder: "artificial intelligence, biotechnology" },
  { key: "skills", label: "Skills", placeholder: "Python, product development" },
  { key: "experienceHighlights", label: "Experience highlights", placeholder: "Startup cofounder, research project" },
  { key: "locationPreferences", label: "Location preferences", placeholder: "New York City, Remote" },
  { key: "targetTerms", label: "Target terms", placeholder: "Fall 2026, Summer 2027" },
  { key: "opportunityTypes", label: "Opportunity types", placeholder: "Internship, Fellowship, Research" },
];

function parseList(value: string) {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function toListDrafts(profile: SearchProfileValues): Record<ListField, string> {
  return {
    locationPreferences: profile.locationPreferences.join(", "),
    targetTerms: profile.targetTerms.join(", "),
    targetRoles: profile.targetRoles.join(", "),
    interests: profile.interests.join(", "),
    skills: profile.skills.join(", "),
    experienceHighlights: profile.experienceHighlights.join(", "),
    opportunityTypes: profile.opportunityTypes.join(", "),
  };
}

function AiList({ title, items }: { title: string; items: string[] }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {items.map((item, index) => <div key={`${title}-${index}`} className="rounded-md border bg-muted/30 p-3"><MessageResponse>{item}</MessageResponse></div>)}
      </CardContent>
    </Card>
  );
}

export function ResumeReviewWorkspace({ initialProfile }: { initialProfile: SearchProfileValues }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<SearchProfileValues>(initialProfile);
  const [listDrafts, setListDrafts] = useState(() => toListDrafts(initialProfile));
  const [resumeText, setResumeText] = useState("");
  const [focus, setFocus] = useState("");
  const [reviewResult, setReviewResult] = useState<ReviewResult | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractedResume, setExtractedResume] = useState<ExtractedResume | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function updateProfile<K extends keyof SearchProfileValues>(key: K, value: SearchProfileValues[K]) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  async function requestReview(resumeOverride?: string) {
    const text = resumeOverride ?? resumeText;
    setReviewing(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/resume-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText: text, focus: focus.trim() || undefined }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Resume review failed");
      setReviewResult(result.data);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Resume review failed");
    } finally {
      setReviewing(false);
    }
  }

  async function uploadResume(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setExtracting(true);
    setError("");
    setMessage("");
    setReviewResult(null);
    setExtractedResume(null);
    try {
      const formData = new FormData();
      formData.set("resume", file);
      const response = await fetch("/api/admin/resume-extract", { method: "POST", body: formData });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Resume upload failed");
      setResumeText(result.data.text);
      setExtractedResume({
        fileName: result.data.fileName,
        kind: result.data.kind,
        pages: result.data.pages,
        characters: result.data.characters,
      });
      setExtracting(false);
      await requestReview(result.data.text);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Resume upload failed");
    } finally {
      setExtracting(false);
    }
  }

  async function save(nextProfile: SearchProfileValues, reviewId?: string) {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/search-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: nextProfile, reviewId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Search profile update failed");
      setProfile(nextProfile);
      setListDrafts(toListDrafts(nextProfile));
      setMessage(`Search profile saved. ${result.meta?.rescored ?? 0} opportunities re-scored.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Search profile update failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Tabs defaultValue="review" className="gap-5">
      <TabsList>
        <TabsTrigger value="review"><FileSearch />Resume review</TabsTrigger>
        <TabsTrigger value="profile"><Sparkles />Search profile</TabsTrigger>
      </TabsList>

      {error && <Alert variant="destructive"><AlertTitle>Couldn’t finish that</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
      {message && <Alert><CheckCircle2 /><AlertTitle>Profile updated</AlertTitle><AlertDescription>{message}</AlertDescription></Alert>}

      <TabsContent value="review" className="space-y-6">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <Card className="h-fit">
            <CardHeader><CardTitle>Add your resume</CardTitle><CardDescription>Upload a PDF, DOCX, or TXT file. Qwen will propose a profile that you can review before it changes your searches.</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <input ref={fileInputRef} type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" className="sr-only" onChange={uploadResume} />
              <Button type="button" variant="outline" size="lg" className="w-full border-dashed" onClick={() => fileInputRef.current?.click()} disabled={extracting || reviewing}>
                {extracting ? <><LoaderCircle className="animate-spin" />Reading resume…</> : reviewing ? <><LoaderCircle className="animate-spin" />Building your profile…</> : <><FileUp />Upload resume and personalize searches</>}
              </Button>
              {extractedResume && <div className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3"><FileCheck2 className="mt-0.5 size-4 shrink-0 text-primary" /><div className="min-w-0"><p className="truncate text-sm font-medium">{extractedResume.fileName}</p><p className="mt-1 text-xs text-muted-foreground">{extractedResume.kind.toUpperCase()}{extractedResume.pages ? ` · ${extractedResume.pages} page${extractedResume.pages === 1 ? "" : "s"}` : ""} · {extractedResume.characters.toLocaleString()} readable characters</p></div></div>}
              <div className="relative py-1"><div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div><div className="relative flex justify-center text-[11px] uppercase"><span className="bg-card px-2 text-muted-foreground">or paste text</span></div></div>
              <div className="space-y-2"><Label htmlFor="resume-text">Resume</Label><Textarea id="resume-text" value={resumeText} onChange={(event) => setResumeText(event.target.value)} placeholder="Paste your resume text here…" className="min-h-80 resize-y font-mono text-xs leading-5" /></div>
              <div className="space-y-2"><Label htmlFor="review-focus">Optional focus</Label><Input id="review-focus" value={focus} onChange={(event) => setFocus(event.target.value)} placeholder="e.g. software engineering internships" maxLength={500} /></div>
              <Alert><ShieldCheck /><AlertTitle>Privacy by design</AlertTitle><AlertDescription>The file is processed in memory and is not stored. Extracted text is sent to Qwen for this review but is not saved; only the structured review and a one-way fingerprint are retained.</AlertDescription></Alert>
              <Button onClick={() => requestReview()} disabled={extracting || reviewing || resumeText.trim().length < 300} className="w-full">
                {reviewing ? <><LoaderCircle className="animate-spin" />Reviewing with Qwen…</> : <><Sparkles />Review resume</>}
              </Button>
            </CardContent>
          </Card>

          {reviewResult ? (
            <div className="space-y-6">
              <Card>
                <CardHeader className="gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3"><div><CardTitle>Resume readiness</CardTitle><CardDescription>{reviewResult.model}</CardDescription></div><Badge className="text-base">{reviewResult.review.overallScore}/100</Badge></div>
                  <Progress value={reviewResult.review.overallScore} className="h-2" />
                </CardHeader>
                <CardContent><MessageResponse>{reviewResult.review.overallAssessment}</MessageResponse></CardContent>
              </Card>
              <div className="grid gap-6 md:grid-cols-2"><AiList title="Strengths" items={reviewResult.review.strengths} /><AiList title="Gaps to address" items={reviewResult.review.gaps} /></div>
              <AiList title="Recruiter signals" items={reviewResult.review.recruiterSignals} />
              {reviewResult.review.bulletRewrites.length > 0 && <Card><CardHeader><CardTitle>Bullet rewrites</CardTitle><CardDescription>Rewrites preserve the facts in your resume; placeholders mark missing metrics.</CardDescription></CardHeader><CardContent className="space-y-4">{reviewResult.review.bulletRewrites.map((rewrite, index) => <div key={`rewrite-${index}`} className="grid gap-3 rounded-lg border p-4"><div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Original</p><MessageResponse>{rewrite.original}</MessageResponse></div><div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-primary">Improved</p><MessageResponse>{rewrite.improved}</MessageResponse></div><div className="text-sm text-muted-foreground"><MessageResponse>{rewrite.rationale}</MessageResponse></div></div>)}</CardContent></Card>}
              <AiList title="Next steps" items={reviewResult.review.nextSteps} />
              <Card className="border-primary/40 bg-primary/5"><CardHeader><CardTitle>Proposed search profile</CardTitle><CardDescription>Preview the model’s recommendation. Nothing changes until you apply it.</CardDescription></CardHeader><CardContent className="space-y-4"><MessageResponse>{reviewResult.review.profileProposal.profileSummary}</MessageResponse><div className="flex flex-wrap gap-2">{[...reviewResult.review.profileProposal.targetRoles, ...reviewResult.review.profileProposal.interests].slice(0, 12).map((item) => <Badge key={item} variant="secondary">{item}</Badge>)}</div><Button onClick={() => save(reviewResult.review.profileProposal, reviewResult.reviewId)} disabled={saving}>{saving ? <LoaderCircle className="animate-spin" /> : <Save />}Apply profile and personalize all searches</Button></CardContent></Card>
            </div>
          ) : (
            <Card className="grid min-h-96 place-items-center border-dashed"><CardContent className="max-w-sm p-8 text-center"><span className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary"><FileSearch className="size-5" /></span><p className="mt-4 font-medium">Your review will appear here</p><p className="mt-2 text-sm leading-6 text-muted-foreground">Qwen will return a structured assessment, targeted bullet rewrites, next steps, and a proposed search profile.</p></CardContent></Card>
          )}
        </div>
      </TabsContent>

      <TabsContent value="profile">
        <Card>
          <CardHeader><CardTitle>Edit the live search profile</CardTitle><CardDescription>Comma-separate list values. Saving immediately re-scores the opportunity database.</CardDescription></CardHeader>
          <CardContent className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="profile-name">Profile name</Label><Input id="profile-name" value={profile.name} onChange={(event) => updateProfile("name", event.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="home-location">Home location</Label><Input id="home-location" value={profile.homeLocation} onChange={(event) => updateProfile("homeLocation", event.target.value)} /></div>
            <div className="space-y-2 md:col-span-2"><Label htmlFor="profile-summary">Profile summary</Label><Textarea id="profile-summary" value={profile.profileSummary} onChange={(event) => updateProfile("profileSummary", event.target.value)} className="min-h-24" /></div>
            <div className="space-y-2"><Label htmlFor="profile-gpa">GPA</Label><Input id="profile-gpa" type="number" min="0" max="4.5" step="0.01" value={profile.gpa ?? ""} onChange={(event) => updateProfile("gpa", event.target.value ? Number(event.target.value) : null)} /></div>
            <div className="flex items-end"><div className="flex h-8 items-center gap-3"><Switch id="undergraduate" checked={profile.currentUndergraduate} onCheckedChange={(checked) => updateProfile("currentUndergraduate", checked)} /><Label htmlFor="undergraduate">Currently an undergraduate</Label></div></div>
            <div className="space-y-2"><Label htmlFor="current-class-year">Current class year</Label><Select value={profile.currentClassYear} onValueChange={(value) => updateProfile("currentClassYear", value as ClassYear)}><SelectTrigger id="current-class-year"><SelectValue /></SelectTrigger><SelectContent>{CLASS_YEARS.map((year) => <SelectItem key={year} value={year}>{year}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="expected-grad-year">Expected graduation year</Label><Input id="expected-grad-year" type="number" min="2026" max="2035" value={profile.expectedGraduationYear} onChange={(event) => updateProfile("expectedGraduationYear", Number(event.target.value))} /></div>
            <div className="flex items-end"><div className="flex h-8 items-center gap-3"><Switch id="work-authorized" checked={profile.usWorkAuthorized} onCheckedChange={(checked) => updateProfile("usWorkAuthorized", checked)} /><Label htmlFor="work-authorized">U.S. work authorized</Label></div></div>
            <div className="flex items-end"><div className="flex h-8 items-center gap-3"><Switch id="us-citizen" checked={profile.usCitizen} onCheckedChange={(checked) => updateProfile("usCitizen", checked)} /><Label htmlFor="us-citizen">U.S. citizen</Label></div></div>
            <div className="flex items-end"><div className="flex h-8 items-center gap-3"><Switch id="veteran" checked={profile.veteran} onCheckedChange={(checked) => updateProfile("veteran", checked)} /><Label htmlFor="veteran">Eligible veteran</Label></div></div>
            <div className="flex items-end"><div className="flex h-8 items-center gap-3"><Switch id="security-clearance" checked={profile.securityClearance} onCheckedChange={(checked) => updateProfile("securityClearance", checked)} /><Label htmlFor="security-clearance">Active security clearance</Label></div></div>
            {listFields.map((field) => <div key={field.key} className="space-y-2"><Label htmlFor={field.key}>{field.label}</Label><Input id={field.key} value={listDrafts[field.key]} onChange={(event) => setListDrafts((current) => ({ ...current, [field.key]: event.target.value }))} placeholder={field.placeholder} /></div>)}
            <div className="md:col-span-2"><Button onClick={() => save({ ...profile, locationPreferences: parseList(listDrafts.locationPreferences), targetTerms: parseList(listDrafts.targetTerms), targetRoles: parseList(listDrafts.targetRoles), interests: parseList(listDrafts.interests), skills: parseList(listDrafts.skills), experienceHighlights: parseList(listDrafts.experienceHighlights), opportunityTypes: parseList(listDrafts.opportunityTypes) })} disabled={saving}>{saving ? <LoaderCircle className="animate-spin" /> : <Save />}Save profile and re-score matches</Button></div>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
