"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginButton({ configured, passwordConfigured, googleConfigured, callbackUrl }: { configured: boolean; passwordConfigured: boolean; googleConfigured: boolean; callbackUrl: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const result = await signIn("credentials", { email, password, redirect: false, callbackUrl });
      if (!result?.ok) {
        setError("That email and password combination is not authorized.");
        return;
      }
      window.location.assign(result.url ?? callbackUrl);
    } catch {
      setError("Sign in is temporarily unavailable. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!configured) return <Button className="w-full" size="lg" disabled>Administrator login unavailable</Button>;

  return <div className="space-y-4">
    {passwordConfigured && <form className="space-y-4" onSubmit={submit}>
      <div className="space-y-2"><Label htmlFor="admin-email">Email</Label><Input id="admin-email" name="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></div>
      <div className="space-y-2"><Label htmlFor="admin-password">Password</Label><Input id="admin-password" name="password" type="password" autoComplete="current-password" minLength={16} required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button className="w-full" size="lg" type="submit" disabled={submitting}>{submitting ? <><LoaderCircle className="animate-spin" />Signing in…</> : "Sign in"}</Button>
    </form>}
    {googleConfigured && <Button className="w-full" size="lg" variant={passwordConfigured ? "outline" : "default"} onClick={() => signIn("google", { callbackUrl })}>Continue with Google</Button>}
  </div>;
}
