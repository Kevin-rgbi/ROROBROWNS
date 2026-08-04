"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SOURCE_TYPES, type MonitoredSource, type SourceType } from "@/lib/domain";

export function SourceManager({ sources }: { sources: MonitoredSource[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [sourceType, setSourceType] = useState<SourceType>("greenhouse");
  const [error, setError] = useState("");
  async function mutate(url: string, method: string, body?: unknown) {
    const response = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    if (!response.ok) { const result = await response.json(); setError(result.error?.message ?? "Source update failed"); return false; }
    setError(""); router.refresh(); return true;
  }
  async function add(formData: FormData) {
    const ok = await mutate("/api/admin/sources", "POST", { name: formData.get("name"), company: formData.get("company"), sourceType, sourceUrl: formData.get("sourceUrl"), boardToken: formData.get("boardToken") || null, priority: Number(formData.get("priority") || 0), enabled: true });
    if (ok) setOpen(false);
  }
  return <div className="space-y-4"><div className="flex justify-end"><Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button><Plus className="size-4" />Add source</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>Add monitored source</DialogTitle><DialogDescription>Use an official public ATS endpoint or a public page that permits automated access.</DialogDescription></DialogHeader><form action={add} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="source-name">Source name</Label><Input id="source-name" name="name" required /></div><div className="space-y-2"><Label htmlFor="source-company">Company</Label><Input id="source-company" name="company" required /></div></div><div className="space-y-2"><Label>Source type</Label><Select value={sourceType} onValueChange={(value) => setSourceType(value as SourceType)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{SOURCE_TYPES.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="source-url">Public source URL</Label><Input id="source-url" name="sourceUrl" type="url" required /></div><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="board-token">Board token</Label><Input id="board-token" name="boardToken" placeholder="Required for ATS sources" /></div><div className="space-y-2"><Label htmlFor="priority">Priority</Label><Input id="priority" name="priority" type="number" defaultValue="0" /></div></div>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button>Add source</Button></DialogFooter></form></DialogContent></Dialog></div><div className="grid gap-4 lg:grid-cols-2">{sources.map((source) => <Card key={source.id}><CardHeader className="flex-row items-start justify-between space-y-0"><div><CardTitle className="text-base">{source.name}</CardTitle><CardDescription>{source.company} · {source.sourceType}</CardDescription></div><Switch checked={source.enabled} onCheckedChange={(enabled) => mutate(`/api/admin/sources/${source.id}`, "PATCH", { enabled })} aria-label={`${source.enabled ? "Disable" : "Enable"} ${source.name}`} /></CardHeader><CardContent><p className="truncate font-mono text-xs text-muted-foreground">{source.sourceUrl}</p><div className="mt-4 grid grid-cols-3 gap-3 text-xs"><div><p className="text-muted-foreground">Priority</p><p className="mt-1 font-mono">{source.priority}</p></div><div><p className="text-muted-foreground">Failures</p><p className="mt-1 font-mono">{source.failureCount}</p></div><div><p className="text-muted-foreground">Last success</p><p className="mt-1">{source.lastSuccessfulAt ? new Date(source.lastSuccessfulAt).toLocaleDateString() : "Never"}</p></div></div><Button variant="ghost" size="sm" className="mt-4 text-destructive" onClick={() => mutate(`/api/admin/sources/${source.id}`, "DELETE")}><Trash2 className="size-4" />Delete</Button></CardContent></Card>)}{!sources.length && <Card className="lg:col-span-2"><CardContent className="p-10 text-center"><p className="font-medium">No sources configured</p><p className="mt-1 text-sm text-muted-foreground">Add a Greenhouse, Lever, Ashby, or approved custom source.</p></CardContent></Card>}</div></div>;
}
