import { internalError, parseBody, requireApiAdmin } from "@/lib/api";
import { getDb } from "@/lib/db";
import { notificationSettings } from "@/lib/db/schema";
import { notificationSettingsSchema } from "@/lib/validation/schemas";
import { eq } from "drizzle-orm";

export async function GET() {
  const auth = await requireApiAdmin(); if ("error" in auth) return auth.error;
  try { return Response.json({ data: (await getDb().select().from(notificationSettings).limit(1))[0] ?? null }); }
  catch (error) { return internalError(error); }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAdmin(); if ("error" in auth) return auth.error;
  const body = await parseBody(request, notificationSettingsSchema); if ("error" in body) return body.error;
  try {
    const db = getDb();
    const [existing] = await db.select().from(notificationSettings).limit(1);
    const [saved] = existing
      ? await db.update(notificationSettings).set({ ...body.data, updatedAt: new Date() }).where(eq(notificationSettings.id, existing.id)).returning()
      : await db.insert(notificationSettings).values(body.data).returning();
    return Response.json({ data: saved });
  } catch (error) { return internalError(error); }
}
