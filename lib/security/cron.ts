import { timingSafeEqual } from "node:crypto";

export function isCronAuthorized(header: string | null, secret = process.env.CRON_SECRET) {
  if (!secret || !header?.startsWith("Bearer ")) return false;
  const provided = Buffer.from(header.slice(7));
  const expected = Buffer.from(secret);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}
