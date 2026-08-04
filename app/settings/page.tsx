import { requireAdmin } from "@/lib/auth";
import { getNotificationSettings } from "@/lib/notifications";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { NotificationSettingsForm } from "@/components/admin/notification-settings-form";

export const dynamic = "force-dynamic";
export default async function SettingsPage() {
  await requireAdmin();
  const settings = await getNotificationSettings();
  return <AppShell><PageHeader eyebrow="Settings" title="Get alerted when the signal is strong." description="Choose which high-value events should leave the dashboard. Credentials remain server-only and notifications default to off." /><NotificationSettingsForm initialSettings={settings} /></AppShell>;
}
