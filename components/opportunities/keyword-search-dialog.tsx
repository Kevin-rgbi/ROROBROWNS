"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

const suggestions = ["research", "artificial intelligence", "software engineering", "biotechnology", "product management"];

export function KeywordSearchDialog({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState("");

  function applyKeyword(value = keyword) {
    const normalized = value.trim();
    if (!normalized) return;
    setOpen(false);
    router.push(`/opportunities?q=${encodeURIComponent(normalized)}`);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Change the focus keyword</DialogTitle>
          <DialogDescription>Search the opportunity feed by role, field, company, or technology.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              className="pl-9"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && applyKeyword()}
              placeholder="Try “clinical research”"
              aria-label="Opportunity keyword"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <Button key={suggestion} type="button" variant="secondary" size="sm" onClick={() => applyKeyword(suggestion)}>
                {suggestion}
              </Button>
            ))}
          </div>
        </div>
        <DialogFooter className="items-center sm:justify-between">
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/keywords"><KeyRound className="size-4" />Manage monitored keywords</Link>
          </Button>
          <Button onClick={() => applyKeyword()} disabled={!keyword.trim()}>Search<ArrowRight className="size-4" /></Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
