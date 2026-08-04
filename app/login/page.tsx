import Link from "next/link";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { LoginButton } from "@/components/admin/login-button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
  const requestedCallback = (await searchParams).callbackUrl;
  const callbackUrl = typeof requestedCallback === "string" && requestedCallback.startsWith("/admin") && !requestedCallback.startsWith("//")
    ? requestedCallback
    : "/admin";
  const passwordConfigured = Boolean(process.env.AUTH_SECRET && process.env.ADMIN_PASSWORD_HASH && process.env.ADMIN_EMAILS);
  const googleConfigured = Boolean(process.env.AUTH_SECRET && process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET && process.env.ADMIN_EMAILS);
  const configured = passwordConfigured || googleConfigured;
  return <main className="grid min-h-screen place-items-center px-4"><div className="absolute right-4 top-4"><ThemeToggle /></div><Card className="w-full max-w-md"><CardHeader className="text-center"><span className="mx-auto mb-3 grid size-11 place-items-center rounded-xl bg-primary/10 text-primary"><LockKeyhole className="size-5" /></span><CardTitle className="text-2xl">Administrator sign in</CardTitle><CardDescription>Private access is restricted to the configured administrator email.</CardDescription></CardHeader><CardContent className="space-y-4"><LoginButton configured={configured} passwordConfigured={passwordConfigured} googleConfigured={googleConfigured} callbackUrl={callbackUrl} />{!configured && <p className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">Administrator login is not configured yet.</p>}<Button asChild variant="ghost" className="w-full"><Link href="/"><ArrowLeft className="size-4" />Back to public dashboard</Link></Button></CardContent></Card></main>;
}
