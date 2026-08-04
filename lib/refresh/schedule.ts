import { apiError, internalError } from "@/lib/api";
import { runRefresh, RefreshInProgressError } from "@/lib/refresh";
import { isCronAuthorized } from "@/lib/security/cron";

type ScheduledRefreshDependencies = {
  authorize: (authorizationHeader: string | null) => boolean;
  run: typeof runRefresh;
};

const DEFAULT_DEPENDENCIES: ScheduledRefreshDependencies = {
  authorize: (authorizationHeader) => isCronAuthorized(authorizationHeader),
  run: runRefresh,
};

export function isScheduledRefreshWindow(now: Date, timeZone = "America/New_York") {
  const hour = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now).find((part) => part.type === "hour")?.value;
  return hour === "04";
}

export async function handleScheduledRefresh(
  request: Request,
  now = new Date(),
  dependencies: ScheduledRefreshDependencies = DEFAULT_DEPENDENCIES,
) {
  if (!dependencies.authorize(request.headers.get("authorization"))) {
    return apiError("Invalid cron authorization", 401, "UNAUTHORIZED");
  }
  if (!isScheduledRefreshWindow(now)) {
    return Response.json({ ok: true, skipped: true, reason: "Outside 4 AM America/New_York window" });
  }
  try {
    return Response.json({ ok: true, ...(await dependencies.run("cron")) });
  } catch (error) {
    if (error instanceof RefreshInProgressError) return apiError(error.message, 409, "REFRESH_IN_PROGRESS");
    return internalError(error);
  }
}
