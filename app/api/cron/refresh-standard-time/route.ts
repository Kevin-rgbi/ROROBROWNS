import { handleScheduledRefresh } from "@/lib/refresh/schedule";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleScheduledRefresh(request);
}
