import { asc } from "drizzle-orm";
import { internalError, parseBody, requireApiAdmin } from "@/lib/api";
import { getDb } from "@/lib/db";
import { keywords } from "@/lib/db/schema";
import { keywordCreateSchema } from "@/lib/validation/schemas";

export async function GET() {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  try { return Response.json({ data: await getDb().select().from(keywords).orderBy(asc(keywords.category), asc(keywords.value)) }); }
  catch (error) { return internalError(error); }
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  const body = await parseBody(request, keywordCreateSchema);
  if ("error" in body) return body.error;
  try {
    const [created] = await getDb().insert(keywords).values(body.data).returning();
    return Response.json({ data: created }, { status: 201 });
  } catch (error) { return internalError(error); }
}
