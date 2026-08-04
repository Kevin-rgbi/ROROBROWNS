import { eq } from "drizzle-orm";
import { apiError, internalError, parseBody, requireApiAdmin } from "@/lib/api";
import { getDb } from "@/lib/db";
import { keywords } from "@/lib/db/schema";
import { keywordPatchSchema } from "@/lib/validation/schemas";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAdmin(); if ("error" in auth) return auth.error;
  const body = await parseBody(request, keywordPatchSchema); if ("error" in body) return body.error;
  try {
    const { id } = await params;
    const [updated] = await getDb().update(keywords).set({ ...body.data, updatedAt: new Date() }).where(eq(keywords.id, id)).returning();
    return updated ? Response.json({ data: updated }) : apiError("Keyword not found", 404, "NOT_FOUND");
  } catch (error) { return internalError(error); }
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAdmin(); if ("error" in auth) return auth.error;
  try {
    const { id } = await params;
    const [deleted] = await getDb().delete(keywords).where(eq(keywords.id, id)).returning({ id: keywords.id });
    return deleted ? Response.json({ data: deleted }) : apiError("Keyword not found", 404, "NOT_FOUND");
  } catch (error) { return internalError(error); }
}
