import { apiError, internalError, parseBody, requireApiAdmin } from "@/lib/api";
import { searchProfileUpdateSchema } from "@/lib/ai/resume-schema";
import { hasDatabase } from "@/lib/db";
import { getSearchProfile, rescoreStoredOpportunities, saveSearchProfile } from "@/lib/search-profile";

export async function GET() {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  try {
    return Response.json({ data: await getSearchProfile() });
  } catch (error) {
    return internalError(error);
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  if (!hasDatabase()) return apiError("Connect the database before saving a search profile", 503, "DATABASE_REQUIRED");
  const body = await parseBody(request, searchProfileUpdateSchema);
  if ("error" in body) return body.error;
  try {
    const saved = await saveSearchProfile(body.data.profile, body.data.reviewId);
    const rescored = await rescoreStoredOpportunities(body.data.profile);
    return Response.json({ data: saved, meta: { rescored } });
  } catch (error) {
    return internalError(error);
  }
}
