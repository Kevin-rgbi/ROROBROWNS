import { internalError, parseBody, requireApiAdmin } from "@/lib/api";
import { createMissedOpportunityDependencies, reportMissedOpportunity } from "@/lib/missed-opportunities";
import { assertSafePublicUrl } from "@/lib/security/url";
import { missedOpportunityReportSchema } from "@/lib/validation/schemas";

export const maxDuration = 60;

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  const body = await parseBody(request, missedOpportunityReportSchema);
  if ("error" in body) return body.error;
  try {
    await assertSafePublicUrl(body.data.url);
    return Response.json(await reportMissedOpportunity(body.data, createMissedOpportunityDependencies()), { status: 201 });
  } catch (error) {
    return internalError(error);
  }
}
