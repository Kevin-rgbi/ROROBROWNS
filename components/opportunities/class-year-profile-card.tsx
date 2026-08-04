"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ChevronDown, GraduationCap, LoaderCircle, Save } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { CLASS_YEARS, type ClassYear, type SearchProfileValues } from "@/lib/domain";

export function ClassYearProfileCard({ profile, isAdmin }: { profile: SearchProfileValues; isAdmin: boolean }) {
  const router = useRouter();
  const [currentClassYear, setCurrentClassYear] = useState<ClassYear>(profile.currentClassYear);
  const [expectedGraduationYear, setExpectedGraduationYear] = useState(String(profile.expectedGraduationYear));
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const changed = currentClassYear !== profile.currentClassYear || Number(expectedGraduationYear) !== profile.expectedGraduationYear;

  async function save() {
    setSaving(true);
    setMessage("");
    try {
      const nextProfile: SearchProfileValues = {
        ...profile,
        currentClassYear,
        expectedGraduationYear: Number(expectedGraduationYear),
        currentUndergraduate: !["Graduate", "Recent graduate"].includes(currentClassYear),
      };
      const response = await fetch("/api/admin/search-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: nextProfile }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Could not save class-year profile");
      setMessage(`Saved. Re-scored ${result.meta?.rescored ?? 0} opportunities.`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save class-year profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardContent className="grid gap-4 p-4 md:grid-cols-[1fr_220px_180px_auto] md:items-end">
        <div>
          <div className="flex items-center gap-2 font-medium"><GraduationCap className="size-4 text-primary" />Class-year eligibility profile</div>
          <p className="mt-1 text-sm text-muted-foreground">These fields control hard eligibility checks before match scoring.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="class-year">Current class year</Label>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button id="class-year" type="button" variant="outline" className="hidden w-full justify-between sm:flex" disabled={!isAdmin}>
                {currentClassYear}
                <ChevronDown className="size-4 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              <DropdownMenuLabel>Class year</DropdownMenuLabel>
              {CLASS_YEARS.map((year) => (
                <DropdownMenuCheckboxItem key={year} checked={currentClassYear === year} onSelect={(event) => { event.preventDefault(); setCurrentClassYear(year); }}>
                  {year}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button type="button" variant="outline" className="w-full justify-between sm:hidden" disabled={!isAdmin}>
                {currentClassYear}
                <ChevronDown className="size-4 opacity-60" />
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom">
              <SheetHeader>
                <SheetTitle>Select class year</SheetTitle>
                <SheetDescription>This updates hard eligibility checks and re-scores the feed after saving.</SheetDescription>
              </SheetHeader>
              <div className="grid gap-2 p-4">
                {CLASS_YEARS.map((year) => (
                  <Button key={year} type="button" variant={currentClassYear === year ? "default" : "outline"} className="justify-between" onClick={() => { setCurrentClassYear(year); setSheetOpen(false); }}>
                    {year}
                    {currentClassYear === year && <Check className="size-4" />}
                  </Button>
                ))}
              </div>
            </SheetContent>
          </Sheet>
        </div>
        <div className="space-y-2">
          <Label htmlFor="graduation-year">Expected graduation</Label>
          <Input id="graduation-year" type="number" min="2026" max="2035" value={expectedGraduationYear} onChange={(event) => setExpectedGraduationYear(event.target.value)} disabled={!isAdmin} />
        </div>
        {isAdmin ? <Button onClick={save} disabled={!changed || saving || Number(expectedGraduationYear) < 2026 || Number(expectedGraduationYear) > 2035}>{saving ? <LoaderCircle className="animate-spin" /> : <Save className="size-4" />}Save</Button> : <Button asChild><Link href="/login">Sign in to edit</Link></Button>}
        {message && <Alert className="md:col-span-4"><AlertDescription>{message}</AlertDescription></Alert>}
      </CardContent>
    </Card>
  );
}
