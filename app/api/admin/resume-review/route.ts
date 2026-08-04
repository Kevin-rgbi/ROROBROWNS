import { APICallError, NoOutputGeneratedError, RetryError } from "ai";
import { apiError, internalError, parseBody, requireApiAdmin } from "@/lib/api";
import { resumeReviewRequestSchema } from "@/lib/ai/resume-schema";
import { reviewResumeWithQwen } from "@/lib/ai/resume";
import { getSearchProfile } from "@/lib/search-profile";

export const maxDuration = 120;

function apiStatus(error: unknown): number | undefined {
  if (APICallError.isInstance(error)) return error.statusCode;
  if (RetryError.isInstance(error)) return apiStatus(error.lastError);
  if (typeof error === "object" && error !== null && "statusCode" in error && typeof error.statusCode === "number") return error.statusCode;
  return undefined;
}

function gatewayErrorType(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const candidate = error as { data?: { error?: { type?: unknown } }; cause?: unknown; lastError?: unknown };
  const type = candidate.data?.error?.type;
  if (typeof type === "string") return type;
  return gatewayErrorType(candidate.cause) ?? gatewayErrorType(candidate.lastError);
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;
  const body = await parseBody(request, resumeReviewRequestSchema);
  if ("error" in body) return body.error;

  try {
    const profile = await getSearchProfile();
    const userId = auth.session.user?.email ?? "administrator";
    const result = await reviewResumeWithQwen(body.data.resumeText, profile, userId, body.data.focus);
    return Response.json({ data: result });
  } catch (error) {
    const status = apiStatus(error);
    if (gatewayErrorType(error) === "customer_verification_required") return apiError("AI Gateway needs billing verification before Qwen can run", 503, "AI_GATEWAY_VERIFICATION");
    if (status === 401 || status === 403) return apiError("AI Gateway authentication is not configured", 503, "AI_GATEWAY_AUTH");
    if (status === 402) return apiError("AI Gateway has no available credits", 503, "AI_GATEWAY_BUDGET");
    if (status === 429) return apiError("The Qwen model is busy. Please try again shortly", 429, "AI_RATE_LIMIT");
    if (status && status >= 500) return apiError("The Qwen provider is temporarily unavailable", 503, "AI_PROVIDER_UNAVAILABLE");
    if (NoOutputGeneratedError.isInstance(error)) return apiError("Qwen could not produce a valid structured review. Please try again", 502, "AI_INVALID_OUTPUT");
    if (error instanceof DOMException && error.name === "TimeoutError") return apiError("The Qwen review timed out. Please try again", 504, "AI_TIMEOUT");
    return internalError(error);
  }
}
