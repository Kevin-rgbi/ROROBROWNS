import { asc, eq } from "drizzle-orm";
import { getDb, hasDatabase } from "@/lib/db";
import pLimit from "p-limit";
import { opportunities, resumeReviews, searchProfiles } from "@/lib/db/schema";
import type { SearchProfileValues } from "@/lib/domain";
import { searchProfileSchema } from "@/lib/ai/resume-schema";
import { scoreOpportunity } from "@/lib/scoring";
import { DEFAULT_SEARCH_PROFILE } from "@/lib/search-profile/defaults";

export async function getSearchProfile(): Promise<SearchProfileValues & { id?: string; lastResumeReviewAt?: Date | null }> {
  if (!hasDatabase()) return DEFAULT_SEARCH_PROFILE;
  const [profile] = await getDb().select().from(searchProfiles).orderBy(asc(searchProfiles.createdAt)).limit(1);
  if (!profile) return DEFAULT_SEARCH_PROFILE;
  return {
    ...searchProfileSchema.parse({ ...DEFAULT_SEARCH_PROFILE, ...profile }),
    id: profile.id,
    lastResumeReviewAt: profile.lastResumeReviewAt,
  };
}

export async function saveSearchProfile(values: SearchProfileValues, reviewId?: string) {
  const db = getDb();
  const [existing] = await db.select().from(searchProfiles).orderBy(asc(searchProfiles.createdAt)).limit(1);
  const now = new Date();
  const [saved] = existing
    ? await db.update(searchProfiles).set({ ...values, lastResumeReviewAt: reviewId ? now : existing.lastResumeReviewAt, updatedAt: now }).where(eq(searchProfiles.id, existing.id)).returning()
    : await db.insert(searchProfiles).values({ ...values, lastResumeReviewAt: reviewId ? now : null }).returning();
  if (reviewId) await db.update(resumeReviews).set({ searchProfileId: saved.id, appliedAt: now }).where(eq(resumeReviews.id, reviewId));
  return saved;
}

export async function rescoreStoredOpportunities(profile: SearchProfileValues) {
  const db = getDb();
  const rows = await db.select().from(opportunities);
  const limit = pLimit(8);
  await Promise.all(rows.map((item) => limit(async () => {
    const scoring = scoreOpportunity(item, new Date(), profile);
    await db.update(opportunities).set({ matchScore: scoring.score, scoreReasons: scoring.reasons, updatedAt: new Date() }).where(eq(opportunities.id, item.id));
  })));
  return rows.length;
}
