# Curated Opportunity Cron Expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expand the existing daily scanner with curated official scientific and student-opportunity sources, multi-source provenance, freshness-aware updates, 0–100 ranking, selective notifications, and a DST-safe 4:00 AM America/New_York schedule.

**Architecture:** Keep the existing `SourceAdapter` contract and refresh pipeline. Add a declarative registry synchronized into the current `sources` table, one additive provenance table, focused HTML-detail extraction, versioned dedupe compatibility, and pure selection functions for scoring, freshness, notifications, and cron timing.

**Tech Stack:** Next.js 16 App Router, TypeScript, Drizzle ORM, Neon PostgreSQL, Vitest, Cheerio, Vercel Cron, Resend, Discord webhooks.

## Global Constraints

- Existing source adapters, application statuses, private notes, source enablement, search profiles, and integrations must remain intact.
- No paid search API is required or enabled.
- Network requests continue through `fetchWithPolicy` with concurrency four.
- Unknown opportunity facts remain null or unspecified; no fabricated dates, compensation, requirements, or URLs.
- The only schema addition is `opportunity_sources`; its rollback drops that table without touching `opportunities`.
- Kevin’s official graduation year remains 2029; explicit 2028 requirements become manual review.
- Scheduled refresh executes only at local hour 04 in `America/New_York`.

---

### Task 1: Add safe multi-source provenance

**Files:**
- Modify: `lib/db/schema.ts`
- Create: `drizzle/0005_opportunity_sources.sql`
- Modify: `drizzle/meta/_journal.json`
- Create: `tests/unit/opportunity-provenance.test.ts`
- Create: `lib/deduplication/provenance.ts`

**Interfaces:**
- Produces: `opportunitySources` Drizzle table.
- Produces: `upsertOpportunitySource(db, values)` and `backfillOpportunitySources(db)`.

- [ ] **Step 1: Write failing provenance tests**

Test that provenance identity is `(opportunityId, discoveredUrl)`, that official source metadata is retained, and that a repeated observation advances `lastSeenAt` without creating a second row. Use a small fake database boundary with exact insert/update values rather than mocking Drizzle internals.

- [ ] **Step 2: Run the focused test and confirm RED**

```bash
npm test -- tests/unit/opportunity-provenance.test.ts
```

Expected: failure because `opportunitySources` and provenance helpers do not exist.

- [ ] **Step 3: Add the schema and migration**

Define the additive table and these indexes:

```ts
uniqueIndex("opportunity_sources_opportunity_url_unique").on(table.opportunityId, table.discoveredUrl)
index("opportunity_sources_source_idx").on(table.sourceId)
index("opportunity_sources_seen_idx").on(table.lastSeenAt)
```

Migration SQL creates the table, foreign keys, indexes, and backfills one row per opportunity with `ON CONFLICT DO NOTHING`. Include a rollback comment containing `DROP TABLE IF EXISTS opportunity_sources;`.

- [ ] **Step 4: Implement provenance upsert**

`upsertOpportunitySource` inserts first-seen metadata and updates `sourceId`, `sourceName`, `sourceUrl`, `contentHash`, `isOfficial`, and `lastSeenAt` on conflict. It must never update an opportunity’s application status or notes.

- [ ] **Step 5: Verify GREEN and migration shape**

```bash
npm test -- tests/unit/opportunity-provenance.test.ts
npm run typecheck
```

- [ ] **Step 6: Commit**

```bash
git add lib/db/schema.ts lib/deduplication/provenance.ts drizzle/0005_opportunity_sources.sql drizzle/meta/_journal.json tests/unit/opportunity-provenance.test.ts
git commit -m "add opportunity source provenance"
```

### Task 2: Add the curated official-source registry

**Files:**
- Create: `lib/sources/registry.ts`
- Create: `tests/unit/source-registry.test.ts`
- Modify: `lib/refresh/index.ts`

**Interfaces:**
- Produces: `CURATED_SOURCES: readonly CuratedSourceDefinition[]`.
- Produces: `getCuratedSourceMetadata(sourceName)`.
- Produces: `syncCuratedSources(db)`.

- [ ] **Step 1: Write failing registry validation tests**

Assert unique names and URLs, HTTPS-only official endpoints, valid existing `SourceType` values, priority from 1–100, nonempty keyword groups, a default detail limit no greater than 20, and coverage for all six categories. Assert synchronization updates identity fields but omits `enabled`, failure counters, and check timestamps from conflict updates.

- [ ] **Step 2: Verify RED**

```bash
npm test -- tests/unit/source-registry.test.ts
```

- [ ] **Step 3: Implement registry definitions**

Add validated official sources across government, research, biomedical, industry, early-career, and funding categories. Reuse `greenhouse`, `lever`, `ashby`, `custom-json`, and `custom-html`; do not add a database enum value.

- [ ] **Step 4: Implement idempotent synchronization**

Use `sources.name` conflict handling. Update only:

```ts
{ company, sourceType, sourceUrl, boardToken, priority, updatedAt }
```

Call `syncCuratedSources(db)` at the beginning of `runRefresh`, before enabled sources are selected.

- [ ] **Step 5: Verify GREEN**

```bash
npm test -- tests/unit/source-registry.test.ts
npm run typecheck
```

- [ ] **Step 6: Commit**

```bash
git add lib/sources/registry.ts lib/refresh/index.ts tests/unit/source-registry.test.ts
git commit -m "add curated official source registry"
```

### Task 3: Expand grouped discovery keywords

**Files:**
- Create: `lib/normalization/keywords.ts`
- Modify: `lib/normalization/index.ts`
- Modify: `lib/refresh/index.ts`
- Create: `tests/unit/discovery-keywords.test.ts`

**Interfaces:**
- Produces: `DISCOVERY_KEYWORD_GROUPS` and `keywordsForGroups(groups)`.
- Preserves: `DEFAULT_OPPORTUNITY_KEYWORDS`, `DEFAULT_SUBJECT_KEYWORDS`, and `matchesKeywords` exports.

- [ ] **Step 1: Write failing keyword behavior tests**

Use literal fixtures proving discovery of a scientific software role, a computational-oncology role without “bioinformatics” in the title, an REU, a travel grant, and a student poster competition. Prove a generic wet-lab cancer assistant with no computing/data signal does not pass the biomedical-computing match.

- [ ] **Step 2: Verify RED**

```bash
npm test -- tests/unit/discovery-keywords.test.ts
```

- [ ] **Step 3: Implement grouped terms and compatibility exports**

Create the four approved groups and derive the legacy default arrays from them so existing callers continue to work. Add `hasBiomedicalComputingSignal(text)` for shared scoring and filtering.

- [ ] **Step 4: Feed registry groups into refresh filtering**

For a curated source, merge only its configured groups with profile/custom keywords. Existing sources continue using all current defaults.

- [ ] **Step 5: Verify GREEN and existing normalization tests**

```bash
npm test -- tests/unit/discovery-keywords.test.ts tests/unit/normalization.test.ts
```

- [ ] **Step 6: Commit**

```bash
git add lib/normalization/keywords.ts lib/normalization/index.ts lib/refresh/index.ts tests/unit/discovery-keywords.test.ts
git commit -m "expand grouped opportunity discovery terms"
```

### Task 4: Improve official HTML index and detail extraction

**Files:**
- Create: `lib/sources/official-html.ts`
- Modify: `lib/sources/custom.ts`
- Create: `tests/unit/official-html-source.test.ts`
- Create: `tests/fixtures/official-program-index.html`
- Create: `tests/fixtures/official-program-detail.html`

**Interfaces:**
- Produces: `extractOfficialProgramCandidates(html, source, metadata)`.
- Produces: `parseOfficialProgramDetail(html, detailUrl, source)`.
- Consumes: existing `chooseApplicationLink`, `fetchWithPolicy`, and normalization parsers.

- [ ] **Step 1: Write failing index/detail tests**

Fixtures must include relevant and irrelevant cards, relative links, a deadline, eligibility, stipend/housing text, and separate “Apply now” URL. Assert only relevant official same-origin candidates are followed and the final record uses the official application URL.

- [ ] **Step 2: Verify RED**

```bash
npm test -- tests/unit/official-html-source.test.ts
```

- [ ] **Step 3: Implement bounded candidate extraction**

Inspect cards, articles, list items, heading-linked sections, and standalone anchors. Normalize labels, reject navigation/social/legal links, require configured discovery signals, dedupe URLs, and cap by `detailPageLimit`.

- [ ] **Step 4: Implement detail parsing and integrate the custom adapter**

Fetch detail pages sequentially per host through `fetchWithPolicy`, parse official fields, and use the detail page as `canonicalUrl`. Keep the current generic path and L’SPACE specialization for non-registry sources.

- [ ] **Step 5: Verify GREEN and link-selection regressions**

```bash
npm test -- tests/unit/official-html-source.test.ts tests/unit/application-links.test.ts tests/unit/lspace-source.test.ts
```

- [ ] **Step 6: Commit**

```bash
git add lib/sources/official-html.ts lib/sources/custom.ts tests/unit/official-html-source.test.ts tests/fixtures/official-program-index.html tests/fixtures/official-program-detail.html
git commit -m "parse curated official program pages"
```

### Task 5: Add compatible multi-source deduplication

**Files:**
- Modify: `lib/deduplication/index.ts`
- Modify: `lib/refresh/index.ts`
- Modify: `tests/unit/deduplication.test.ts`

**Interfaces:**
- Produces: `createDedupeKeyV2(input)` and preserves `createDedupeKey(input)` as the legacy key.
- Produces: `choosePreferredSource(current, incoming)`.

- [ ] **Step 1: Write failing dedupe tests**

Prove same organization/title/location/term across an ATS and an official page resolves to one identity; different Summer 2027 and Summer 2028 cycles remain distinct; official higher-priority metadata wins; application status, private notes, and original discovery date are preserved.

- [ ] **Step 2: Verify RED**

```bash
npm test -- tests/unit/deduplication.test.ts
```

- [ ] **Step 3: Implement the versioned key and preference helper**

Hash normalized company, title, location, and `semester ?? programYear`. The source preference helper compares official registry membership and source priority, never user-owned fields.

- [ ] **Step 4: Update refresh lookup and provenance writes**

Lookup by URL, V2 key, then legacy key. On a match, upsert provenance and selectively replace canonical/source fields only when the incoming source wins. Update the stored dedupe key to V2 as records are rediscovered.

- [ ] **Step 5: Verify GREEN**

```bash
npm test -- tests/unit/deduplication.test.ts tests/unit/opportunity-provenance.test.ts
```

- [ ] **Step 6: Commit**

```bash
git add lib/deduplication/index.ts lib/refresh/index.ts tests/unit/deduplication.test.ts
git commit -m "deduplicate opportunities across official sources"
```

### Task 6: Make refresh updates freshness-aware

**Files:**
- Create: `lib/refresh/change-detection.ts`
- Modify: `lib/refresh/index.ts`
- Create: `tests/unit/refresh-change-detection.test.ts`

**Interfaces:**
- Produces: `classifyOpportunityChange(existing, incoming)` returning `new`, `unchanged`, `updated`, `reopened`, or `closed`.

- [ ] **Step 1: Write failing change-classification tests**

Cover identical content, changed deadline, changed eligibility, changed official URL, reopening, explicit closure, and description-only formatting changes normalized to the same content hash.

- [ ] **Step 2: Verify RED**

```bash
npm test -- tests/unit/refresh-change-detection.test.ts
```

- [ ] **Step 3: Implement pure change classification**

Use content hash plus explicit deadline, eligibility, location, application URL, and active-state comparisons. Return a stable change label and whether notification consideration is allowed.

- [ ] **Step 4: Update refresh counters and writes**

Unchanged rows update only verification/freshness/source-observation fields. Material updates increment `updatedCount`; reopened rows increment `reopenedCount`; run summary includes `unchangedCount` and `notificationCandidateCount`.

- [ ] **Step 5: Verify GREEN**

```bash
npm test -- tests/unit/refresh-change-detection.test.ts tests/unit/refresh-date-hygiene.test.ts
```

- [ ] **Step 6: Commit**

```bash
git add lib/refresh/change-detection.ts lib/refresh/index.ts tests/unit/refresh-change-detection.test.ts
git commit -m "track material opportunity changes"
```

### Task 7: Extend ranking to an explainable 0–100 score

**Files:**
- Modify: `lib/scoring/index.ts`
- Modify: `lib/classification/index.ts`
- Modify: `lib/domain.ts`
- Modify: `lib/db/schema.ts`
- Create: `drizzle/0006_match_score_threshold.sql`
- Modify: `drizzle/meta/_journal.json`
- Modify: `tests/unit/scoring.test.ts`
- Modify: `tests/unit/classification.test.ts`

**Interfaces:**
- `scoreOpportunity` continues returning `{ score, reasons }`, now bounded to 0–100.
- `OpportunityDecision` adds `manualReviewNeeded` and `manualReviewReason`.

- [ ] **Step 1: Write failing scoring and 2028-review tests**

Assert a fully eligible computational-oncology software role scores at least 85; generic wet-lab work does not receive biomedical-computing points; a strong NYC software internship outranks it; hard-ineligible roles score 0; unknown citizenship/GPA remains reviewable; explicit 2028 graduation sets the approved manual-review reason without changing the profile.

- [ ] **Step 2: Verify RED**

```bash
npm test -- tests/unit/scoring.test.ts tests/unit/classification.test.ts
```

- [ ] **Step 3: Implement weighted categories**

Calculate each approved category independently, clamp each category to its cap, combine to 0–100, and retain granular `ScoreReason` entries. Eligibility gates run first.

- [ ] **Step 4: Add manual-review fields and threshold migration**

Expose manual-review values in `OpportunityView`. Migration changes the notification default to 85 and updates only rows where `high_match_threshold = 7`.

- [ ] **Step 5: Verify GREEN**

```bash
npm test -- tests/unit/scoring.test.ts tests/unit/classification.test.ts tests/unit/eligibility.test.ts
npm run typecheck
```

- [ ] **Step 6: Commit**

```bash
git add lib/scoring/index.ts lib/classification/index.ts lib/domain.ts lib/db/schema.ts drizzle/0006_match_score_threshold.sql drizzle/meta/_journal.json tests/unit/scoring.test.ts tests/unit/classification.test.ts
git commit -m "rank opportunities on a 100 point scale"
```

### Task 8: Select strict nightly notifications

**Files:**
- Create: `lib/notifications/selection.ts`
- Modify: `lib/notifications/index.ts`
- Modify: `lib/refresh/index.ts`
- Create: `tests/unit/notification-selection.test.ts`

**Interfaces:**
- Produces: `selectNotificationOpportunities(items, now, limit = 10)`.
- Extends refresh notification candidates with deadline, change type, rolling/early-close signals, underclass signal, and classification.

- [ ] **Step 1: Write failing selection tests**

Assert score-85 inclusion, score-75 urgent/rolling/underclass/computational inclusion, exclusion of weak filler, ordering by score then urgency then freshness, reopened inclusion, and a hard ten-opportunity maximum.

- [ ] **Step 2: Verify RED**

```bash
npm test -- tests/unit/notification-selection.test.ts
```

- [ ] **Step 3: Implement the pure selector**

Filter only new/reopened/materially updated items, apply the approved thresholds, sort deterministically, and slice to ten.

- [ ] **Step 4: Reuse existing delivery integrations**

Pass selected items to the existing email/Discord renderer. Preserve tracked-application deadline and failing-source sections. Include score, urgency, one fit reason, one missing requirement, and official application URL.

- [ ] **Step 5: Verify GREEN**

```bash
npm test -- tests/unit/notification-selection.test.ts
```

- [ ] **Step 6: Commit**

```bash
git add lib/notifications/selection.ts lib/notifications/index.ts lib/refresh/index.ts tests/unit/notification-selection.test.ts
git commit -m "send selective nightly opportunity alerts"
```

### Task 9: Schedule at 4:00 AM America/New_York

**Files:**
- Create: `lib/refresh/schedule.ts`
- Modify: `app/api/cron/refresh/route.ts`
- Create: `app/api/cron/refresh-standard-time/route.ts`
- Modify: `vercel.json`
- Create: `tests/unit/refresh-schedule.test.ts`

**Interfaces:**
- Produces: `isScheduledRefreshWindow(now, timeZone = "America/New_York")`.
- Produces: `handleScheduledRefresh(request, now?)` shared by both authenticated routes.

- [ ] **Step 1: Write failing EST/EDT tests**

Use fixed instants proving 08:00 UTC maps to 04 during daylight time, 09:00 UTC maps to 04 during standard time, the other candidate is skipped, authentication is required before the time check, and manual refresh remains unrestricted.

- [ ] **Step 2: Verify RED**

```bash
npm test -- tests/unit/refresh-schedule.test.ts tests/unit/cron-auth.test.ts
```

- [ ] **Step 3: Implement shared authenticated scheduling**

Return a no-op HTTP 200 outside local hour 04. Export `dynamic = "force-dynamic"` and `maxDuration = 300` from both routes. Keep `RefreshInProgressError` handling unchanged.

- [ ] **Step 4: Configure two daily UTC candidates**

```json
{
  "crons": [
    { "path": "/api/cron/refresh", "schedule": "0 8 * * *" },
    { "path": "/api/cron/refresh-standard-time", "schedule": "0 9 * * *" }
  ]
}
```

- [ ] **Step 5: Verify GREEN and build configuration**

```bash
npm test -- tests/unit/refresh-schedule.test.ts tests/unit/cron-auth.test.ts
npm run build
```

- [ ] **Step 6: Commit**

```bash
git add lib/refresh/schedule.ts app/api/cron/refresh/route.ts app/api/cron/refresh-standard-time/route.ts vercel.json tests/unit/refresh-schedule.test.ts
git commit -m "run refresh at four AM New York time"
```

### Task 10: Migrate, sync, and verify the full system

**Files:**
- Modify: `README.md`
- Modify: `app/admin/refresh-runs/page.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Admin refresh history displays new/updated/reopened/unchanged/error counts from `refresh_runs.summary`.
- README documents registry management, schedule semantics, migration, and rollback.

- [ ] **Step 1: Add UI assertions where existing component tests permit**

Verify status wording remains compatible and document the expected refresh summary fields in a pure formatter test.

- [ ] **Step 2: Update observability and documentation**

Show material updates separately from unchanged observations. Document `npm run db:migrate`, provenance rollback, adding/disabling registry sources, the two UTC candidate schedules, and the 4:00 AM New York gate.

- [ ] **Step 3: Run complete local verification**

```bash
npm test
npm run typecheck
npm run lint
npm run build
git diff --check
```

Expected: zero test failures, zero TypeScript errors, zero lint errors, successful production build, and no whitespace errors.

- [ ] **Step 4: Apply the additive migration and validate production data**

```bash
npm run db:migrate
```

Verify opportunity count is unchanged, private notes/status counts are unchanged, provenance count is at least the opportunity count, current administrator-disabled sources remain disabled, and the notification threshold is 85 only where it previously equaled 7.

- [ ] **Step 5: Sync the registry and run one authenticated refresh**

Use the deployed admin refresh or protected cron invocation. Confirm source failures are isolated, new sources report success/failure individually, unchanged rows do not inflate `updatedCount`, and no expired opportunity is reactivated.

- [ ] **Step 6: Commit final documentation and observability**

```bash
git add README.md app/admin/refresh-runs/page.tsx app/page.tsx
git commit -m "document curated opportunity refreshes"
```

- [ ] **Step 7: Push, open a pull request, monitor checks, deploy, and verify production**

Confirm GitHub quality checks, Vercel preview, migration, production deployment, live dashboard, and the next scheduled 4:00 AM America/New_York run.
