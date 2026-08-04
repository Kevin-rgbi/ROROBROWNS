import { desc } from "drizzle-orm";
import { requireApiAdmin, internalError } from "@/lib/api";
import { getDb } from "@/lib/db";
import { refreshErrors } from "@/lib/db/schema";

export async function GET() {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  try { return Response.json({ data: await getDb().select().from(refreshErrors).orderBy(desc(refreshErrors.createdAt)).limit(250) }); }
  catch (error) { return internalError(error); }
}
