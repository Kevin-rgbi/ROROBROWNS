"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { KEYWORD_CATEGORIES } from "@/lib/domain";

type Keyword = { id: string; value: string; category: (typeof KEYWORD_CATEGORIES)[number]; enabled: boolean; weight: number };

export function KeywordManager({ keywords }: { keywords: Keyword[] }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [category, setCategory] = useState<Keyword["category"]>("subject");
  const [error, setError] = useState("");
  async function mutate(url: string, method: string, body?: unknown) {
    const response = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    if (!response.ok) { const result = await response.json(); setError(result.error?.message ?? "Keyword update failed"); return false; }
    setError(""); router.refresh(); return true;
  }
  async function add() {
    if (!value.trim()) return;
    if (await mutate("/api/admin/keywords", "POST", { value, category, enabled: true, weight: category === "exclude" ? -2 : 1 })) setValue("");
  }
  return <div className="space-y-6"><Card><CardHeader><CardTitle>Add vocabulary</CardTitle><CardDescription>Opportunity and subject terms require both categories to match. Exclusions help suppress noise.</CardDescription></CardHeader><CardContent><div className="flex flex-col gap-3 sm:flex-row"><Input value={value} onChange={(event) => setValue(event.target.value)} placeholder="e.g. computational biology" onKeyDown={(event) => { if (event.key === "Enter") add(); }} /><Select value={category} onValueChange={(item) => setCategory(item as Keyword["category"])}><SelectTrigger className="sm:w-48"><SelectValue /></SelectTrigger><SelectContent>{KEYWORD_CATEGORIES.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select><Button onClick={add}><Plus className="size-4" />Add keyword</Button></div>{error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}</CardContent></Card><div className="grid gap-4 lg:grid-cols-3">{KEYWORD_CATEGORIES.map((group) => { const items = keywords.filter((keyword) => keyword.category === group); return <Card key={group}><CardHeader><div className="flex items-center justify-between"><CardTitle className="capitalize">{group}</CardTitle><Badge variant="secondary">{items.length}</Badge></div><CardDescription>{group === "opportunity" ? "Program and role signals" : group === "subject" ? "Target disciplines and domains" : "Terms that lower relevance"}</CardDescription></CardHeader><CardContent className="space-y-2">{items.map((keyword) => <div key={keyword.id} className="flex items-center gap-2 rounded-md border p-2.5"><Switch checked={keyword.enabled} onCheckedChange={(enabled) => mutate(`/api/admin/keywords/${keyword.id}`, "PATCH", { enabled })} aria-label={`${keyword.enabled ? "Disable" : "Enable"} ${keyword.value}`} /><span className="min-w-0 flex-1 truncate text-sm">{keyword.value}</span><span className="font-mono text-xs text-muted-foreground">{keyword.weight > 0 ? "+" : ""}{keyword.weight}</span><Button variant="ghost" size="icon-sm" onClick={() => mutate(`/api/admin/keywords/${keyword.id}`, "DELETE")} aria-label={`Delete ${keyword.value}`}><Trash2 className="size-3.5" /></Button></div>)}{!items.length && <p className="rounded-md border border-dashed p-5 text-center text-xs text-muted-foreground">No custom terms yet.</p>}</CardContent></Card>; })}</div></div>;
}
