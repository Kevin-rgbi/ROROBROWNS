"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { APPLICATION_STATUSES, type ApplicationStatus } from "@/lib/domain";

export function OpportunityAdminEditor({ id, initialStatus, initialNotes, isActive }: { id: string; initialStatus: ApplicationStatus; initialNotes: string | null | undefined; isActive: boolean }) {
  const router = useRouter();
  const [status, setStatus] = useState<ApplicationStatus>(initialStatus);
  const [notes, setNotes] = useState(initialNotes ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  async function update(values: Record<string, unknown>) {
    setSaving(true); setMessage("");
    const response = await fetch(`/api/opportunities/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
    setSaving(false);
    setMessage(response.ok ? "Saved" : "Could not save changes");
    if (response.ok) router.refresh();
  }
  return <Card><CardHeader><CardTitle>Application workspace</CardTitle><CardDescription>Private to authorized administrators.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="space-y-2"><Label>Application status</Label><Select value={status} onValueChange={(value) => setStatus(value as ApplicationStatus)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{APPLICATION_STATUSES.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="private-notes">Private notes</Label><Textarea id="private-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={7} placeholder="Contacts, follow-ups, interview notes…" /></div>{message && <p aria-live="polite" className="text-xs text-muted-foreground">{message}</p>}<div className="flex flex-wrap gap-2"><Button disabled={saving} onClick={() => update({ applicationStatus: status, privateNotes: notes || null })}><Save className="size-4" />{saving ? "Saving…" : "Save"}</Button><Button variant="outline" onClick={() => update({ isActive: !isActive, applicationStatus: isActive ? "Archived" : "Not Reviewed" })}><Archive className="size-4" />{isActive ? "Archive" : "Restore"}</Button></div></CardContent></Card>;
}
