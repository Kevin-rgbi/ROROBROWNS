import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { apiError, internalError, parseBody, requireApiAdmin } from "@/lib/api";
import { getDb } from "@/lib/db";
import { missedOpportunities } from "@/lib/db/schema";
import { missedOpportunityPatchSchema } from "@/lib/validation/schemas";

const patchSchema = missedOpportunityPatchSchema.extend({ id: z.uuid() });

export async function GET() {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  try {
    return Response.json({ data: await getDb().select().from(missedOpportunities).orderBy(desc(missedOpportunities.submittedAt)).limit(200) });
  } catch (error) {
    return internalError(error);
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  const body = await parseBody(request, patchSchema);
  if ("error" in body) return body.error;
  const { id, resolved, resolutionNotes } = body.data;
  try {
    const [updated] = await getDb().update(missedOpportunities).set({
      resolvedAt: resolved ? new Date() : null,
      resolutionNotes: resolutionNotes ?? null,
      updatedAt: new Date(),
    }).where(eq(missedOpportunities.id, id)).returning();
    return updated ? Response.json({ data: updated }) : apiError("Missed-opportunity report not found", 404, "NOT_FOUND");
  } catch (error) {
    return internalError(error);
  }
}
