"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

type Settings = { emailEnabled: boolean; discordEnabled: boolean; highMatchThreshold: number; deadlineDays: number; sourceFailureThreshold: number };
const defaults: Settings = { emailEnabled: false, discordEnabled: false, highMatchThreshold: 85, deadlineDays: 7, sourceFailureThreshold: 3 };

export function NotificationSettingsForm({ initialSettings }: { initialSettings: Settings | null }) {
  const [settings, setSettings] = useState(initialSettings ?? defaults);
  const [message, setMessage] = useState("");
  const update = <K extends keyof Settings>(key: K, value: Settings[K]) => setSettings((current) => ({ ...current, [key]: value }));
  async function save() {
    setMessage("Saving…");
    const response = await fetch("/api/admin/notification-settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) });
    setMessage(response.ok ? "Settings saved" : "Could not save settings");
  }
  return <Card className="max-w-3xl"><CardHeader><CardTitle>Notification rules</CardTitle><CardDescription>Delivery stays disabled until both the setting and its server-side credential are configured.</CardDescription></CardHeader><CardContent className="space-y-6"><div className="flex items-center justify-between rounded-lg border p-4"><div><Label htmlFor="email-notifications">Email through Resend</Label><p className="mt-1 text-xs text-muted-foreground">Requires RESEND_API_KEY and NOTIFICATION_EMAIL.</p></div><Switch id="email-notifications" checked={settings.emailEnabled} onCheckedChange={(value) => update("emailEnabled", value)} /></div><div className="flex items-center justify-between rounded-lg border p-4"><div><Label htmlFor="discord-notifications">Discord webhook</Label><p className="mt-1 text-xs text-muted-foreground">Requires DISCORD_WEBHOOK_URL.</p></div><Switch id="discord-notifications" checked={settings.discordEnabled} onCheckedChange={(value) => update("discordEnabled", value)} /></div><div className="grid gap-4 sm:grid-cols-3"><div className="space-y-2"><Label htmlFor="threshold">High-match score</Label><Input id="threshold" type="number" min="0" max="100" value={settings.highMatchThreshold} onChange={(event) => update("highMatchThreshold", Number(event.target.value))} /><p className="text-xs text-muted-foreground">The strict selector never treats a score below 85 as an unconditional high match.</p></div><div className="space-y-2"><Label htmlFor="deadline-days">Deadline window (days)</Label><Input id="deadline-days" type="number" min="1" max="90" value={settings.deadlineDays} onChange={(event) => update("deadlineDays", Number(event.target.value))} /></div><div className="space-y-2"><Label htmlFor="failure-threshold">Source failure threshold</Label><Input id="failure-threshold" type="number" min="1" max="20" value={settings.sourceFailureThreshold} onChange={(event) => update("sourceFailureThreshold", Number(event.target.value))} /></div></div></CardContent><CardFooter className="justify-between border-t"><p aria-live="polite" className="text-xs text-muted-foreground">{message}</p><Button onClick={save}>Save settings</Button></CardFooter></Card>;
}
