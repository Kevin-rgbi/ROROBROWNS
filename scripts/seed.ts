import { getDb } from "@/lib/db";
import { opportunities } from "@/lib/db/schema";
import { demoOpportunities } from "@/lib/data/demo";
import { createContentHash, createDedupeKey } from "@/lib/deduplication";

if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEV_SEED !== "true") throw new Error("Development seed is disabled in production");

const db = getDb();
for (const item of demoOpportunities) {
  const { id: _id, ...values } = item;
  void _id;
  await db.insert(opportunities).values({
    ...values,
    canonicalUrl: item.canonicalUrl ?? item.applyUrl,
    dedupeKey: createDedupeKey(item),
    contentHash: createContentHash(item),
    isDevelopmentSeed: true,
  }).onConflictDoNothing({ target: opportunities.canonicalUrl });
}
console.log(`Seeded ${demoOpportunities.length} development-only opportunities.`);
