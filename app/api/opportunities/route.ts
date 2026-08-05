import { eq } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";
import { apiError, internalError, parseBody, requireApiAdmin } from "@/lib/api";
import { getDb } from "@/lib/db";
import { opportunities } from "@/lib/db/schema";
import { createContentHash, createDedupeKey } from "@/lib/deduplication";
import type { ClassYear } from "@/lib/domain";
import { getOpportunities } from "@/lib/data/queries";
import { normalizeOpportunity } from "@/lib/normalization";
import { scoreOpportunity } from "@/lib/scoring";
import { getSearchProfile } from "@/lib/search-profile";
import { opportunityCreateSchema, opportunityQuerySchema } from "@/lib/validation/schemas";
import { parsePublicUrl } from "@/lib/security/url";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = opportunityQuerySchema.safeParse(Object.fromEntries(url.searchParams));
    if (!query.success) return apiError("Invalid query parameters", 422, "VALIDATION_ERROR", query.error.issues);
    const isAdmin = Boolean(await getAdminSession());
    let items = await getOpportunities({ includePrivate: isAdmin, includeInactive: isAdmin && query.data.active !== "true" });
    const q = query.data.q?.toLowerCase();
    if (q) items = items.filter((item) => `${item.company} ${item.position} ${item.location} ${item.description}`.toLowerCase().includes(q));
    if (query.data.minScore !== undefined) items = items.filter((item) => item.matchScore >= query.data.minScore!);
    if (query.data.company) items = items.filter((item) => item.company === query.data.company);
    if (query.data.location) items = items.filter((item) => item.location?.toLowerCase().includes(query.data.location!.toLowerCase()));
    if (query.data.type) items = items.filter((item) => item.opportunityType === query.data.type);
    if (query.data.category) items = items.filter((item) => item.category === query.data.category);
    if (query.data.subtype) items = items.filter((item) => item.subtype === query.data.subtype);
    if (query.data.remote) items = items.filter((item) => item.remoteStatus === query.data.remote);
    if (query.data.semester) items = items.filter((item) => item.semester === query.data.semester);
    if (query.data.programYear) items = items.filter((item) => item.programYear === query.data.programYear);
    if (query.data.major) items = items.filter((item) => item.requiredMajor?.toLowerCase().includes(query.data.major!.toLowerCase()));
    if (query.data.maxGpa !== undefined) items = items.filter((item) => item.minimumGpa !== null && item.minimumGpa !== undefined && item.minimumGpa <= query.data.maxGpa!);
    if (query.data.deadlineBefore) items = items.filter((item) => item.deadline && item.deadline <= query.data.deadlineBefore!);
    if (query.data.deadlineAfter) items = items.filter((item) => item.deadline && item.deadline >= query.data.deadlineAfter!);
    if (query.data.discoveredAfter) items = items.filter((item) => item.dateDiscovered >= query.data.discoveredAfter!);
    if (query.data.freshmanEligible) items = items.filter((item) => item.freshmanEligible === (query.data.freshmanEligible === "true"));
    if (query.data.sophomoreEligible) items = items.filter((item) => item.sophomoreEligible === (query.data.sophomoreEligible === "true"));
    if (query.data.paid) items = items.filter((item) => query.data.paid === "unknown" ? item.paid === null || item.paid === undefined : item.paid === (query.data.paid === "true"));
    if (query.data.classification !== "all") items = items.filter((item) => item.finalClassification === query.data.classification);
    if (query.data.eligibility !== "all") {
      items = items.filter((item) => query.data.eligibility === "eligible-likely"
        ? ["Eligible", "Likely eligible"].includes(item.eligibilityStatus)
        : query.data.eligibility === "review"
          ? item.eligibilityStatus === "Eligibility unclear"
          : item.eligibilityStatus === query.data.eligibility);
    }
    if (query.data.classYear !== "all") items = items.filter((item) => item.eligibleClassYears.includes(query.data.classYear as ClassYear));
    if (query.data.gradYear !== "all") items = items.filter((item) => item.requiredGraduationYear?.includes(query.data.gradYear));
    if (query.data.deadline === "unknown") items = items.filter((item) => !item.deadline);
    if (query.data.deadline === "rolling") items = items.filter((item) => /rolling|open until filled/i.test(`${item.description} ${item.eligibility ?? ""}`));
    if (query.data.deadline === "7" || query.data.deadline === "30") {
      const max = new Date();
      max.setDate(max.getDate() + Number(query.data.deadline));
      items = items.filter((item) => item.deadline && item.deadline >= new Date() && item.deadline <= max);
    }
    if (query.data.status && isAdmin) items = items.filter((item) => item.applicationStatus === query.data.status);
    if (query.data.active !== "all") items = items.filter((item) => item.isActive === (query.data.active === "true"));
    items.sort((a, b) => query.data.sort === "newest" ? b.dateDiscovered.getTime() - a.dateDiscovered.getTime() : query.data.sort === "posted" ? (b.datePosted?.getTime() ?? 0) - (a.datePosted?.getTime() ?? 0) : query.data.sort === "deadline" ? (a.deadline?.getTime() ?? Infinity) - (b.deadline?.getTime() ?? Infinity) : query.data.sort === "company" ? a.company.localeCompare(b.company) : query.data.sort === "status" ? a.applicationStatus.localeCompare(b.applicationStatus) : b.matchScore - a.matchScore);
    const total = items.length;
    const start = (query.data.page - 1) * query.data.pageSize;
    return Response.json({ data: items.slice(start, start + query.data.pageSize), meta: { page: query.data.page, pageSize: query.data.pageSize, total } });
  } catch (error) { return internalError(error); }
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin(); if ("error" in auth) return auth.error;
  const body = await parseBody(request, opportunityCreateSchema); if ("error" in body) return body.error;
  try {
    parsePublicUrl(body.data.applyUrl);
    parsePublicUrl(body.data.sourceUrl);
    const item = normalizeOpportunity({ ...body.data, sourceName: body.data.sourceName || "Manual" });
    const scoring = scoreOpportunity(item, new Date(), await getSearchProfile());
    const canonicalUrl = item.canonicalUrl ?? item.applyUrl;
    const [existing] = await getDb().select({ id: opportunities.id }).from(opportunities).where(eq(opportunities.canonicalUrl, canonicalUrl)).limit(1);
    if (existing) return apiError("An opportunity with this application URL already exists", 409, "DUPLICATE");
    const [created] = await getDb().insert(opportunities).values({
      ...item,
      sourceName: "Manual",
      canonicalUrl,
      dedupeKey: createDedupeKey(item),
      contentHash: createContentHash(item),
      matchScore: scoring.score,
      scoreReasons: scoring.reasons,
      applicationStatus: body.data.applicationStatus,
      privateNotes: body.data.privateNotes,
    }).returning();
    return Response.json({ data: created }, { status: 201 });
  } catch (error) { return internalError(error); }
}
