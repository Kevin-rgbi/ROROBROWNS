import { ZodError, type ZodType } from "zod";
import { getAdminSession } from "@/lib/auth";

export function apiError(message: string, status = 400, code = "BAD_REQUEST", details?: unknown) {
  return Response.json({ error: { code, message, details } }, { status });
}

export async function requireApiAdmin() {
  const session = await getAdminSession();
  if (!session) return { error: apiError("Administrator authentication required", 401, "UNAUTHORIZED") } as const;
  return { session } as const;
}

export async function parseBody<T>(request: Request, schema: ZodType<T>) {
  try {
    return { data: schema.parse(await request.json()) } as const;
  } catch (error) {
    if (error instanceof ZodError) return { error: apiError("Validation failed", 422, "VALIDATION_ERROR", error.issues) } as const;
    return { error: apiError("Request body must be valid JSON", 400, "INVALID_JSON") } as const;
  }
}

export function internalError(error: unknown) {
  console.error("api_error", error);
  return apiError("An unexpected server error occurred", 500, "INTERNAL_ERROR");
}
