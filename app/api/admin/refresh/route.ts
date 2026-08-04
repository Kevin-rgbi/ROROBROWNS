import { apiError, internalError, requireApiAdmin } from "@/lib/api";
import { runRefresh, RefreshInProgressError } from "@/lib/refresh";

export const maxDuration = 300;

export async function POST() {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  try {
    return Response.json({ ok: true, ...(await runRefresh("manual")) });
  } catch (error) {
    if (error instanceof RefreshInProgressError) return apiError(error.message, 409, "REFRESH_IN_PROGRESS");
    return internalError(error);
  }
}
