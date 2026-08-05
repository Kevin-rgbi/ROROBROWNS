import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { apiError, internalError, parseBody, requireApiAdmin } from "@/lib/api";
import { getDb } from "@/lib/db";
import { discoveryReviewItems } from "@/lib/db/schema";
import { discoveryReviewPatchSchema } from "@/lib/validation/schemas";

const patchSchema = discoveryReviewPatchSchema.extend({ id: z.uuid() });

export async function GET() {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  try {
    return Response.json({ data: await getDb().select().from(discoveryReviewItems).orderBy(desc(discoveryReviewItems.createdAt)).limit(200) });
  } catch (error) {
    return internalError(error);
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  const body = await parseBody(request, patchSchema);
  if ("error" in body) return body.error;
  const { id, status, resolutionNotes } = body.data;
  try {
    const [updated] = await getDb().update(discoveryReviewItems).set({
      status,
      resolutionNotes: resolutionNotes ?? null,
      resolvedAt: status === "pending" ? null : new Date(),
      updatedAt: new Date(),
    }).where(eq(discoveryReviewItems.id, id)).returning();
    return updated ? Response.json({ data: updated }) : apiError("Review item not found", 404, "NOT_FOUND");
  } catch (error) {
    return internalError(error);
  }
}
