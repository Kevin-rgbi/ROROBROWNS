import { desc } from "drizzle-orm";
import { internalError, parseBody, requireApiAdmin } from "@/lib/api";
import { getDb } from "@/lib/db";
import { sources } from "@/lib/db/schema";
import { assertSafePublicUrl } from "@/lib/security/url";
import { sourceCreateSchema } from "@/lib/validation/schemas";

export async function GET() {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  try { return Response.json({ data: await getDb().select().from(sources).orderBy(desc(sources.priority)) }); }
  catch (error) { return internalError(error); }
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  const body = await parseBody(request, sourceCreateSchema);
  if ("error" in body) return body.error;
  try {
    await assertSafePublicUrl(body.data.sourceUrl);
    const [created] = await getDb().insert(sources).values({ ...body.data, boardToken: body.data.boardToken || null }).returning();
    return Response.json({ data: created }, { status: 201 });
  } catch (error) { return internalError(error); }
}
