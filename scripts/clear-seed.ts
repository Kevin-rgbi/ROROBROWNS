import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { opportunities } from "@/lib/db/schema";

const deleted = await getDb().delete(opportunities).where(eq(opportunities.isDevelopmentSeed, true)).returning({ id: opportunities.id });
console.log(`Removed ${deleted.length} development seed opportunities.`);
