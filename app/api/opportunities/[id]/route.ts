import { eq } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";
import { apiError, internalError, parseBody, requireApiAdmin } from "@/lib/api";
import { getDb } from "@/lib/db";
import { opportunities } from "@/lib/db/schema";
import { getOpportunity } from "@/lib/data/queries";
import { opportunityPatchSchema } from "@/lib/validation/schemas";
import { canonicalizeUrl } from "@/lib/deduplication";
import { cleanText, sanitizeDescription } from "@/lib/normalization/parsers";
import { parsePublicUrl } from "@/lib/security/url";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const item = await getOpportunity(id, Boolean(await getAdminSession()));
    return item ? Response.json({ data: item }) : apiError("Opportunity not found", 404, "NOT_FOUND");
  } catch (error) { return internalError(error); }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAdmin(); if ("error" in auth) return auth.error;
  const body = await parseBody(request, opportunityPatchSchema); if ("error" in body) return body.error;
  try {
    const { id } = await params;
    const safeValues = { ...body.data };
    if (safeValues.description !== undefined) safeValues.description = sanitizeDescription(safeValues.description);
    if (safeValues.shortDescription !== undefined && safeValues.shortDescription !== null) safeValues.shortDescription = cleanText(safeValues.shortDescription);
    const urlValues = safeValues.applyUrl ? { applyUrl: canonicalizeUrl(parsePublicUrl(safeValues.applyUrl).toString()), canonicalUrl: canonicalizeUrl(safeValues.applyUrl) } : {};
    const [updated] = await getDb().update(opportunities).set({ ...safeValues, ...urlValues, updatedAt: new Date() }).where(eq(opportunities.id, id)).returning();
    return updated ? Response.json({ data: updated }) : apiError("Opportunity not found", 404, "NOT_FOUND");
  } catch (error) { return internalError(error); }
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAdmin(); if ("error" in auth) return auth.error;
  try {
    const { id } = await params;
    const [item] = await getDb().select().from(opportunities).where(eq(opportunities.id, id)).limit(1);
    if (!item) return apiError("Opportunity not found", 404, "NOT_FOUND");
    if (item.sourceName !== "Manual" && !item.isDevelopmentSeed) return apiError("Only manually added opportunities can be deleted", 409, "NOT_MANUAL");
    await getDb().delete(opportunities).where(eq(opportunities.id, id));
    return new Response(null, { status: 204 });
  } catch (error) { return internalError(error); }
}
