"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, Bookmark, CheckCircle2, EyeOff, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ApplicationStatus, DuplicateApplicationStatus, FinalClassification } from "@/lib/domain";

type QuickAction = "save" | "applied" | "hide";

export function OpportunityQuickActions({ id, position, applyUrl, finalClassification, duplicateApplicationStatus, isAdmin = false, showApplyLabel = false }: { id: string; position: string; applyUrl: string; finalClassification: FinalClassification; duplicateApplicationStatus: DuplicateApplicationStatus; isAdmin?: boolean; showApplyLabel?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState<QuickAction | null>(null);
  const [error, setError] = useState("");

  async function patch(action: QuickAction, body: { applicationStatus?: ApplicationStatus; isActive?: boolean }) {
    setPending(action);
    setError("");
    try {
      const response = await fetch(`/api/opportunities/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Could not update opportunity");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update opportunity");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex flex-wrap justify-end gap-1">
      {["APPLIED", "APPLICATION CONFIRMED"].includes(duplicateApplicationStatus) ? (
        <Button type="button" variant="outline" size={showApplyLabel ? "sm" : "icon"} disabled aria-label={`Already applied to ${position}`}><CheckCircle2 className="size-4" />{showApplyLabel && "Applied"}</Button>
      ) : (
        <Button asChild variant={finalClassification === "APPLY NOW" && showApplyLabel ? "default" : "ghost"} size={showApplyLabel ? "sm" : "icon"}>
          <a href={applyUrl} target="_blank" rel="noopener noreferrer" aria-label={`${finalClassification === "APPLY NOW" ? "Apply to" : "Review posting for"} ${position}`}>
            {showApplyLabel && (finalClassification === "APPLY NOW" ? "Apply" : "Review")}
            <ArrowUpRight className="size-4" />
          </a>
        </Button>
      )}
      {isAdmin && (
        <>
          <Button type="button" variant="ghost" size="icon" aria-label={`Save ${position}`} disabled={pending !== null} onClick={() => patch("save", { applicationStatus: "Interested" })}>
            {pending === "save" ? <LoaderCircle className="size-4 animate-spin" /> : <Bookmark className="size-4" />}
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label={`Mark ${position} applied`} disabled={pending !== null} onClick={() => patch("applied", { applicationStatus: "Applied" })}>
            {pending === "applied" ? <LoaderCircle className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label={`Hide ${position}`} disabled={pending !== null} onClick={() => patch("hide", { isActive: false })}>
            {pending === "hide" ? <LoaderCircle className="size-4 animate-spin" /> : <EyeOff className="size-4" />}
          </Button>
          {error && <span className="sr-only" role="alert">{error}</span>}
        </>
      )}
    </div>
  );
}
