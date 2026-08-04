import { eq } from "drizzle-orm";
import { apiError, internalError, parseBody, requireApiAdmin } from "@/lib/api";
import { getDb } from "@/lib/db";
import { sources } from "@/lib/db/schema";
import { assertSafePublicUrl } from "@/lib/security/url";
import { sourcePatchSchema } from "@/lib/validation/schemas";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  const body = await parseBody(request, sourcePatchSchema);
  if ("error" in body) return body.error;
  try {
    if (body.data.sourceUrl) await assertSafePublicUrl(body.data.sourceUrl);
    const { id } = await params;
    const [updated] = await getDb().update(sources).set({ ...body.data, updatedAt: new Date() }).where(eq(sources.id, id)).returning();
    return updated ? Response.json({ data: updated }) : apiError("Source not found", 404, "NOT_FOUND");
  } catch (error) { return internalError(error); }
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  try {
    const { id } = await params;
    const [deleted] = await getDb().delete(sources).where(eq(sources.id, id)).returning({ id: sources.id });
    return deleted ? Response.json({ data: deleted }) : apiError("Source not found", 404, "NOT_FOUND");
  } catch (error) { return internalError(error); }
}
