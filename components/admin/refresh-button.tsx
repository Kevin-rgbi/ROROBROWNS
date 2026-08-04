"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RefreshButton() {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  async function refresh() {
    setRunning(true); setMessage("");
    const response = await fetch("/api/admin/refresh", { method: "POST" });
    const body = await response.json();
    setRunning(false);
    setMessage(response.ok ? `Found ${body.opportunitiesFound} opportunities` : body.error?.message ?? "Refresh failed");
    if (response.ok) router.refresh();
  }
  return <div className="flex items-center gap-3"><span aria-live="polite" className="hidden text-xs text-muted-foreground sm:inline">{message}</span><Button onClick={refresh} disabled={running}><RefreshCw className={running ? "size-4 animate-spin" : "size-4"} />{running ? "Refreshing…" : "Run refresh"}</Button></div>;
}
