"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function ManualOpportunityDialog({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function submit(formData: FormData) {
    setSaving(true); setError("");
    const applyUrl = String(formData.get("applyUrl"));
    const response = await fetch("/api/opportunities", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      company: formData.get("company"), position: formData.get("position"), description: formData.get("description"), location: formData.get("location"),
      sourceName: "Manual", sourceType: "custom-json", sourceUrl: applyUrl, applyUrl,
    }) });
    setSaving(false);
    if (!response.ok) { const body = await response.json(); setError(body.error?.message ?? "Could not add opportunity"); return; }
    setOpen(false); router.refresh();
  }
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild>{children}</DialogTrigger><DialogContent className="sm:max-w-xl"><DialogHeader><DialogTitle>Add an opportunity</DialogTitle><DialogDescription>Use this for a lead that is not covered by a monitored source.</DialogDescription></DialogHeader><form action={submit} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="company">Company</Label><Input id="company" name="company" required /></div><div className="space-y-2"><Label htmlFor="position">Position</Label><Input id="position" name="position" required /></div></div><div className="space-y-2"><Label htmlFor="applyUrl">Application URL</Label><Input id="applyUrl" name="applyUrl" type="url" required /></div><div className="space-y-2"><Label htmlFor="location">Location</Label><Input id="location" name="location" /></div><div className="space-y-2"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" rows={6} required /></div>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={saving}>{saving ? "Adding…" : "Add opportunity"}</Button></DialogFooter></form></DialogContent></Dialog>;
}
