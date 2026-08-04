"use client";

import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <span className="mx-auto mb-3 grid size-11 place-items-center rounded-xl bg-destructive/10 text-destructive"><AlertTriangle className="size-5" /></span>
          <CardTitle>Opportunity Monitor hit a snag</CardTitle>
          <CardDescription>The request could not complete. You can retry safely or return to the dashboard.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button onClick={reset}><RotateCcw className="size-4" />Try again</Button>
          <Button asChild variant="outline"><Link href="/"><Home className="size-4" />Dashboard</Link></Button>
        </CardContent>
      </Card>
    </main>
  );
}
