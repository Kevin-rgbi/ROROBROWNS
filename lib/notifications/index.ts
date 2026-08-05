import { Resend } from "resend";
import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { getDb, hasDatabase } from "@/lib/db";
import { notificationEvents, notificationSettings, opportunities, sources } from "@/lib/db/schema";
import type { NotificationOpportunityCandidate } from "@/lib/notifications/selection";
import { selectNotificationOpportunities } from "@/lib/notifications/selection";
import { createNotificationFingerprint, notificationReason } from "@/lib/notifications/fingerprint";

let resend: Resend | null = null;
function getResend() {
  if (!process.env.RESEND_API_KEY) return null;
  resend ??= new Resend(process.env.RESEND_API_KEY);
  return resend;
}

export async function notifyHighMatch(items: NotificationOpportunityCandidate[]) {
  if (!hasDatabase()) return 0;
  const [settings] = await getDb().select().from(notificationSettings).limit(1);
  if (!settings) return 0;
  const selected = selectNotificationOpportunities(items, new Date(), 10, settings.highMatchThreshold, settings.deadlineDays);
  const fingerprints = selected.map((item) => createNotificationFingerprint(item, notificationReason(item)));
  const history = fingerprints.length
    ? await getDb().select({ fingerprint: notificationEvents.fingerprint }).from(notificationEvents).where(inArray(notificationEvents.fingerprint, fingerprints))
    : [];
  const delivered = new Set(history.map((item) => item.fingerprint));
  const qualifying = selected.filter((item) => !delivered.has(createNotificationFingerprint(item, notificationReason(item))));
  const deadlineLimit = new Date(Date.now() + settings.deadlineDays * 86_400_000);
  const [deadlines, failingSources] = await Promise.all([
    getDb().select().from(opportunities).where(and(
      inArray(opportunities.applicationStatus, ["Interested", "Applying"]),
      eq(opportunities.isActive, true),
      gte(opportunities.deadline, new Date()),
      lte(opportunities.deadline, deadlineLimit),
    )),
    getDb().select().from(sources).where(gte(sources.failureCount, settings.sourceFailureThreshold)),
  ]);
  if (!qualifying.length && !deadlines.length && !failingSources.length) return 0;
  const sections = [
    qualifying.length ? `Opportunity alerts:\n${qualifying.map((item) => {
      const fitReason = item.scoreReasons.find((entry) => entry.points > 0)?.label ?? "Strong profile fit";
      const missing = item.missingInformation[0] ?? "No critical requirement currently missing";
      return `• ${item.company} — ${item.position} (score ${item.matchScore}, ${notificationReason(item)})\n  Fit: ${fitReason}\n  Verify: ${missing}\n  ${item.applyUrl}`;
    }).join("\n")}` : "",
    deadlines.length ? `Approaching deadlines:\n${deadlines.map((item) => `• ${item.company} — ${item.position}: ${item.deadline?.toLocaleDateString()}`).join("\n")}` : "",
    failingSources.length ? `Repeated source failures:\n${failingSources.map((source) => `• ${source.name}: ${source.failureCount} consecutive failures`).join("\n")}` : "",
  ].filter(Boolean);
  const lines = sections.join("\n\n");
  const totalAlerts = qualifying.length + deadlines.length + failingSources.length;

  const mailer = getResend();
  const recordedChannels: string[] = [];
  if (settings.emailEnabled && mailer && process.env.NOTIFICATION_EMAIL) {
    await mailer.emails.send({
      from: "Opportunity Monitor <onboarding@resend.dev>",
      to: process.env.NOTIFICATION_EMAIL,
      subject: `${totalAlerts} Opportunity Monitor alert${totalAlerts === 1 ? "" : "s"}`,
      text: `Opportunity Monitor found:\n\n${lines}`,
    });
    recordedChannels.push("email");
  }

  if (settings.discordEnabled && process.env.DISCORD_WEBHOOK_URL) {
    const response = await fetch(process.env.DISCORD_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: `**Opportunity Monitor alerts**\n${lines}`.slice(0, 1_950) }),
    });
    if (!response.ok) throw new Error(`Discord webhook returned HTTP ${response.status}`);
    recordedChannels.push("discord");
  }
  if (!recordedChannels.length && qualifying.length) recordedChannels.push("none");
  const deliveryRows = qualifying.flatMap((item) => item.opportunityId ? recordedChannels.map((channel) => ({
    opportunityId: item.opportunityId!,
    reason: notificationReason(item),
    channel,
    fingerprint: createNotificationFingerprint(item, notificationReason(item)),
    contentHash: item.contentHash ?? "unknown",
  })) : []);
  if (deliveryRows.length) await getDb().insert(notificationEvents).values(deliveryRows).onConflictDoNothing();
  return qualifying.length;
}

export async function getNotificationSettings() {
  if (!hasDatabase()) return null;
  return getDb().select().from(notificationSettings).limit(1).then((rows) => rows[0] ?? null);
}

export async function saveNotificationSettings(id: string, values: typeof notificationSettings.$inferInsert) {
  return getDb().update(notificationSettings).set({ ...values, updatedAt: new Date() }).where(eq(notificationSettings.id, id)).returning();
}
