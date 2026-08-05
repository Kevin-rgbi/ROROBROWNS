import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { apiError, internalError, parseBody, requireApiAdmin } from "@/lib/api";
import { getDb } from "@/lib/db";
import { discoveryQueries } from "@/lib/db/schema";
import { discoveryQueryPatchSchema } from "@/lib/validation/schemas";

const patchSchema = discoveryQueryPatchSchema.extend({ id: z.uuid() });

export async function GET() {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  try {
    return Response.json({ data: await getDb().select().from(discoveryQueries).orderBy(desc(discoveryQueries.priority)) });
  } catch (error) {
    return internalError(error);
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  const body = await parseBody(request, patchSchema);
  if ("error" in body) return body.error;
  const { id, ...changes } = body.data;
  try {
    const [updated] = await getDb().update(discoveryQueries).set({ ...changes, updatedAt: new Date() }).where(eq(discoveryQueries.id, id)).returning();
    return updated ? Response.json({ data: updated }) : apiError("Discovery query not found", 404, "NOT_FOUND");
  } catch (error) {
    return internalError(error);
  }
}
