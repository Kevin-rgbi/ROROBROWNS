# Nontraditional Opportunity Discovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend Opportunity Monitor so official non-ATS programs, feeds, listings, sitemaps, calendars, controlled search results, and manually reported misses enter the existing normalized opportunity pipeline and launch safely in production.

**Architecture:** Add validated program/source-kind types, nullable program fields, and additive operational tables while retaining all legacy fields. New focused adapters produce `OpportunityInput` drafts and share deterministic detection, normalization, eligibility, scoring, deduplication, persistence, notification, and observability paths already owned by `runRefresh`.

**Tech Stack:** Next.js 16 App Router, TypeScript strict mode, React 19, Neon PostgreSQL, Drizzle ORM, Zod, Cheerio XML/HTML parsing, Vercel Cron, Vercel AI Gateway/Qwen fallback, Resend, Discord, Vitest.

## Global Constraints

- Do not remove or change the behavior of Greenhouse, Lever, Ashby, custom JSON, custom HTML, or L’SPACE adapters.
- Do not replace PostgreSQL, the current cron routes, Resend, Discord, Qwen, deduplication, eligibility gates, or application tracking.
- Keep every migration additive and preserve existing rows, private notes, statuses, search profiles, source enablement, and refresh history.
- Use deterministic parsing before Qwen; Qwen may choose only from official page content and discovered URLs.
- Use `fetchWithPolicy` for every network request and retain SSRF, rate-limit, timeout, retry, and redirect protections.
- Do not crawl unrestricted domains, authenticated pages, CAPTCHA-protected pages, or sources that disallow automated access.
- Unit tests use local fixtures only and never call a live source, search engine, or AI provider.
- Keep the 4:00 AM `America/New_York` cron behavior and five-minute Vercel function limit.
- New network source definitions remain disabled until fixture-backed parsing and official-source validation pass.
- Work only in the clean implementation checkout; do not modify the user’s dirty workspace.

## File Map

### Core types and persistence

- Modify `lib/domain.ts`: export validated category, subtype, source-kind, discovery-channel, program-state, date, and score types; extend `OpportunityInput` and `MonitoredSource`.
- Modify `lib/db/schema.ts`: add nullable opportunity/source/provenance fields and new operational tables.
- Create `drizzle/0007_nontraditional_opportunities.sql`: additive columns and indexes.
- Create `drizzle/0008_discovery_operations.sql`: additive operational tables and seed queries.
- Create `drizzle/rollback/0007_nontraditional_opportunities.sql` and `drizzle/rollback/0008_discovery_operations.sql`.
- Modify `drizzle/meta/_journal.json`: register migrations 0007 and 0008.
- Modify `lib/validation/schemas.ts`: validate all new write/query payloads.

### Program extraction and classification

- Create `lib/programs/compatibility.ts`: legacy opportunity-type and source-type mappings.
- Create `lib/programs/dates.ts`: labeled multi-date extraction with confidence.
- Create `lib/programs/detection.ts`: accept/review/reject page detection.
- Create `lib/programs/extraction.ts`: deterministic JSON-LD, metadata, labeled-section, eligibility, funding, requirement, and URL extraction.
- Create `lib/ai/program-extraction.ts`: schema-validated Qwen fallback for unresolved official-page facts.
- Create `lib/programs/identity.ts`: program-family and cohort-aware identity keys.
- Modify `lib/normalization/index.ts` and `lib/normalization/parsers.ts`: merge structured program facts without weakening employment normalization.

### Source adapters and policy

- Create `lib/sources/program-page.ts`: single official program-page adapter.
- Create `lib/sources/listing-page.ts`: bounded candidate discovery and detail fetching.
- Create `lib/sources/feed.ts`: RSS 2.0, Atom, and newsroom discovery.
- Create `lib/sources/sitemap.ts`: bounded XML sitemap discovery with patterns.
- Create `lib/sources/calendar.ts`: iCalendar and approved event parsing.
- Create `lib/sources/search.ts`: optional Brave Search provider and official-page validation.
- Create `lib/sources/robots.ts`: cached robots policy evaluation.
- Create `lib/sources/cadence.ts`: due-source selection.
- Modify `lib/sources/index.ts`, `lib/sources/types.ts`, `lib/sources/custom.ts`, `lib/sources/official-html.ts`, `lib/sources/fetch.ts`, and `lib/sources/registry.ts`.

### Decision pipeline and operations

- Create `lib/eligibility/program.ts`: broader non-employment eligibility facts and five-state result.
- Create `lib/scoring/program.ts`: category-aware structured score.
- Modify `lib/eligibility/index.ts`, `lib/scoring/index.ts`, `lib/classification/index.ts`, and `lib/deduplication/index.ts`.
- Modify `lib/deduplication/provenance.ts`: URL role and discovery provenance.
- Create `lib/refresh/persist-opportunity.ts`: shared normalized upsert path for scheduled and missed submissions.
- Create `lib/refresh/source-result.ts`: source-kind result recording.
- Modify `lib/refresh/index.ts`, `lib/refresh/change-detection.ts`, and `lib/refresh/summary.ts`.
- Modify `lib/notifications/index.ts` and `lib/notifications/selection.ts`; create `lib/notifications/fingerprint.ts`.

### APIs and admin UI

- Create `app/api/opportunities/report-missed/route.ts` and `lib/missed-opportunities/index.ts`.
- Create `app/api/admin/discovery-queries/route.ts`, `app/api/admin/review-items/route.ts`, and `app/api/admin/missed-opportunities/route.ts`.
- Create `app/admin/discovery/page.tsx` and `components/admin/discovery-workspace.tsx`.
- Modify `components/admin/source-manager.tsx`, `app/admin/sources/page.tsx`, `app/admin/refresh-runs/page.tsx`, `app/admin/page.tsx`, and `components/layout/app-shell.tsx`.
- Modify `app/api/opportunities/route.ts` and `components/opportunities/opportunity-explorer.tsx` to expose category/subtype filters.
- Modify `.env.example` and `README.md`.

---

### Task 1: Add validated program and source-kind types

**Files:**
- Modify: `lib/domain.ts`
- Create: `lib/programs/compatibility.ts`
- Modify: `lib/validation/schemas.ts`
- Test: `tests/unit/program-types.test.ts`

**Interfaces:**
- Produces: `OpportunityCategory`, `OpportunitySubtype`, `SourceKind`, `DiscoveryChannel`, `ProgramApplicationState`, `ParsedOpportunityDate`, `ProgramEligibilityResult`, `OpportunityScoreBreakdown`, `legacyOpportunityType(subtype)`, and `legacySourceType(kind)`.
- Existing `OpportunityInput.sourceType` remains required; `sourceKind` and structured program fields are optional.

- [ ] **Step 1: Write failing compatibility and validation tests**

```ts
expect(legacyOpportunityType("founder_program")).toBe("Accelerator");
expect(legacyOpportunityType("scholarship")).toBe("Scholarship");
expect(legacySourceType("rss")).toBe("custom-html");
expect(opportunityInputSchema.parse({ ...fixture, category: "entrepreneurship", subtype: "founder_program" }).subtype).toBe("founder_program");
```

- [ ] **Step 2: Run the focused test and verify it fails because the new exports do not exist**

Run: `npm test -- tests/unit/program-types.test.ts`

- [ ] **Step 3: Add literal arrays, inferred union types, compatibility maps, and optional input/source fields**

Use `as const` arrays as the single runtime/type source. Reject unknown strings through Zod; do not extend existing PostgreSQL enums.

- [ ] **Step 4: Run focused tests and type checking**

Run: `npm test -- tests/unit/program-types.test.ts && npm run typecheck`

- [ ] **Step 5: Commit**

```bash
git add lib/domain.ts lib/programs/compatibility.ts lib/validation/schemas.ts tests/unit/program-types.test.ts
git commit -m "add nontraditional opportunity types"
```

### Task 2: Add backward-compatible database storage

**Files:**
- Modify: `lib/db/schema.ts`
- Create: `drizzle/0007_nontraditional_opportunities.sql`
- Create: `drizzle/0008_discovery_operations.sql`
- Create: `drizzle/rollback/0007_nontraditional_opportunities.sql`
- Create: `drizzle/rollback/0008_discovery_operations.sql`
- Modify: `drizzle/meta/_journal.json`
- Test: `tests/unit/discovery-schema.test.ts`

**Interfaces:**
- Produces Drizzle tables `discoveryQueries`, `missedOpportunities`, `discoveryReviewItems`, `refreshSourceResults`, `notificationEvents`, and `opportunityScoreEvents`.
- Extends `opportunities`, `sources`, and `opportunitySources` only with nullable/defaulted fields from the approved design.

- [ ] **Step 1: Write a failing schema-contract test**

```ts
expect(opportunities.category.name).toBe("category");
expect(sources.sourceKind.name).toBe("source_kind");
expect(discoveryQueries).toBeDefined();
expect(missedOpportunities).toBeDefined();
expect(refreshSourceResults).toBeDefined();
```

- [ ] **Step 2: Run the schema test and verify missing columns/tables fail**

Run: `npm test -- tests/unit/discovery-schema.test.ts`

- [ ] **Step 3: Add Drizzle columns and operational tables**

Use text for money/source wording, JSONB typed arrays/objects for extensible facts, UUID foreign keys, `timestamptz`, and indexes on category, subtype, application deadline, source kind, review status, run/source, query due time, and notification fingerprint.

- [ ] **Step 4: Write SQL migrations and safe rollbacks**

`0007` adds columns with `ADD COLUMN IF NOT EXISTS`, backfills `category`, `subtype`, and `source_kind` only where null, and leaves legacy values untouched. `0008` creates tables/indexes with `IF NOT EXISTS` and inserts seed queries with stable unique keys. Rollbacks drop only 0008 tables and 0007 columns/indexes.

- [ ] **Step 5: Verify schema tests, type checking, SQL naming, and migration journal order**

Run: `npm test -- tests/unit/discovery-schema.test.ts && npm run typecheck && git diff --check`

- [ ] **Step 6: Commit**

```bash
git add lib/db/schema.ts drizzle/0007_nontraditional_opportunities.sql drizzle/0008_discovery_operations.sql drizzle/rollback/0007_nontraditional_opportunities.sql drizzle/rollback/0008_discovery_operations.sql drizzle/meta/_journal.json tests/unit/discovery-schema.test.ts
git commit -m "add discovery program storage"
```

### Task 3: Parse labeled program dates and requirements

**Files:**
- Create: `lib/programs/dates.ts`
- Create: `lib/programs/extraction.ts`
- Create: `tests/fixtures/program-expression-interest.html`
- Create: `tests/fixtures/program-priority-deadline.html`
- Create: `tests/fixtures/program-interview-date.html`
- Test: `tests/unit/program-extraction.test.ts`

**Interfaces:**
- Produces `parseProgramDates(text, now): ParsedOpportunityDate[]` and `extractProgramFacts(html, pageUrl, now): ProgramFacts`.
- `ProgramFacts` contains application state, dates, commitment, money/source wording, nullable requirement flags, eligibility facts, contact information, and official URL candidates.

- [ ] **Step 1: Add fixtures and failing tests for date meaning**

```ts
expect(facts.programApplicationState).toBe("expression_of_interest");
expect(facts.priorityDeadline?.toISOString()).toBe("2026-08-10T00:00:00.000Z");
expect(facts.applicationDeadline?.toISOString()).toBe("2026-09-01T00:00:00.000Z");
expect(facts.interviewDate?.toISOString()).toBe("2026-09-21T00:00:00.000Z");
expect(facts.applicationDeadline).not.toEqual(facts.interviewDate);
```

- [ ] **Step 2: Run the focused test and verify the parser is missing**

Run: `npm test -- tests/unit/program-extraction.test.ts`

- [ ] **Step 3: Implement date parsing with labeled patterns, source text, and confidence**

Parse final, priority, interview, information-session, open, start, and end labels independently. Represent rolling admissions without fabricating a deadline.

- [ ] **Step 4: Implement deterministic fact extraction**

Read JSON-LD, Open Graph, headings, definition lists, tables, labeled sections, and links. Return null for unknown facts and preserve official wording for amounts and requirements.

- [ ] **Step 5: Run focused tests and existing normalization tests**

Run: `npm test -- tests/unit/program-extraction.test.ts tests/unit/normalization.test.ts`

- [ ] **Step 6: Commit**

```bash
git add lib/programs/dates.ts lib/programs/extraction.ts tests/fixtures/program-*.html tests/unit/program-extraction.test.ts
git commit -m "extract structured program facts"
```

### Task 4: Detect active opportunities and reject archive noise

**Files:**
- Create: `lib/programs/detection.ts`
- Create: `tests/fixtures/program-past-cohort.html`
- Create: `tests/fixtures/program-rolling.html`
- Test: `tests/unit/program-detection.test.ts`

**Interfaces:**
- Produces `detectOpportunityPage(input): { decision: "accept" | "review" | "reject"; confidence: number; reasons: string[] }`.
- Consumes `ProgramFacts`, official-page URL, title, and cleaned text.

- [ ] **Step 1: Write failing accept/review/reject tests**

```ts
expect(detectOpportunityPage(active).decision).toBe("accept");
expect(detectOpportunityPage(pastRecap).decision).toBe("reject");
expect(detectOpportunityPage(unknownCycle).decision).toBe("review");
```

- [ ] **Step 2: Verify the detector test fails**

Run: `npm test -- tests/unit/program-detection.test.ts`

- [ ] **Step 3: Implement positive, negative, official-source, and active-cycle rules**

Require an application URL, future deadline, rolling state, qualifying registration, expression of interest, or recognizable upcoming opening. Reject alumni/news/archive/course-only pages.

- [ ] **Step 4: Run detection and activity tests**

Run: `npm test -- tests/unit/program-detection.test.ts tests/unit/opportunity-activity.test.ts`

- [ ] **Step 5: Commit**

```bash
git add lib/programs/detection.ts tests/fixtures/program-past-cohort.html tests/fixtures/program-rolling.html tests/unit/program-detection.test.ts
git commit -m "detect active official programs"
```

### Task 5: Build the reusable program-page and listing adapters

**Files:**
- Create: `lib/sources/program-page.ts`
- Create: `lib/sources/listing-page.ts`
- Create: `lib/ai/program-extraction.ts`
- Modify: `lib/sources/official-html.ts`
- Modify: `lib/sources/custom.ts`
- Modify: `lib/sources/types.ts`
- Test: `tests/unit/program-page-source.test.ts`
- Test: `tests/unit/listing-page-source.test.ts`
- Test: `tests/unit/program-ai-fallback.test.ts`

**Interfaces:**
- Produces `parseProgramPage(html, pageUrl, source, now): ProgramPageResult` and `extractListingCandidates(html, source): OfficialProgramCandidate[]`.
- Existing custom HTML curated sources delegate to these helpers; L’SPACE remains specialized.

- [ ] **Step 1: Write failing fixture tests for an undergraduate program, founder accelerator, scholarship, official Instagram-linked page, multiple-link listing, and embedded application URL**

```ts
expect(result.input.category).toBe("entrepreneurship");
expect(result.input.educationLevels).toContain("undergraduate");
expect(result.input.fundingAmount).toBe("$5,000");
expect(candidates).toHaveLength(2);
expect(result.input.officialApplicationUrl).toBe("https://apply.example.edu/form");
```

- [ ] **Step 2: Run both adapter tests and verify failure**

Run: `npm test -- tests/unit/program-page-source.test.ts tests/unit/listing-page-source.test.ts`

- [ ] **Step 3: Implement program-page normalization and review metadata**

Map facts into `OpportunityInput`, set legacy compatibility fields, use deterministic application-link ranking, and expose detector/confidence data without persisting rejected pages.

- [ ] **Step 4: Implement bounded listing discovery**

Apply allowed domains, same-origin defaults, include/exclude patterns, canonicalization, navigation rejection, keyword hints, and `detailPageLimit`.

- [ ] **Step 5: Delegate curated custom HTML behavior without changing generic or L’SPACE paths**

Invoke a schema-validated Qwen extraction fallback only when deterministic facts remain low-confidence. The fallback receives bounded official-page text and discovered link candidates, and its output is discarded if it returns a URL outside that candidate set.

- [ ] **Step 6: Add a fake-model test proving Qwen is skipped for confident pages and cannot invent URLs**

Run: `npm test -- tests/unit/program-ai-fallback.test.ts`

- [ ] **Step 7: Run new and existing official HTML/L’SPACE tests**

Run: `npm test -- tests/unit/program-page-source.test.ts tests/unit/listing-page-source.test.ts tests/unit/program-ai-fallback.test.ts tests/unit/official-html-source.test.ts tests/unit/lspace-source.test.ts tests/unit/application-links.test.ts`

- [ ] **Step 8: Commit**

```bash
git add lib/sources/program-page.ts lib/sources/listing-page.ts lib/ai/program-extraction.ts lib/sources/official-html.ts lib/sources/custom.ts lib/sources/types.ts tests/unit/program-page-source.test.ts tests/unit/listing-page-source.test.ts tests/unit/program-ai-fallback.test.ts tests/fixtures
git commit -m "add reusable official program adapters"
```

### Task 6: Add robots, RSS/Atom, sitemap, and calendar discovery

**Files:**
- Create: `lib/sources/robots.ts`
- Create: `lib/sources/feed.ts`
- Create: `lib/sources/sitemap.ts`
- Create: `lib/sources/calendar.ts`
- Create: `tests/fixtures/program-feed.xml`
- Create: `tests/fixtures/program-sitemap.xml`
- Create: `tests/fixtures/program-calendar.ics`
- Test: `tests/unit/non-ats-source-adapters.test.ts`

**Interfaces:**
- Produces `parseFeed`, `parseSitemap`, `parseCalendar`, and `isRobotsAllowed` helpers returning bounded official candidate URLs or event drafts.
- Every discovered web page is normalized by the Task 5 program-page path.

- [ ] **Step 1: Write failing feed, sitemap, calendar, and robots tests**

```ts
expect(parseFeed(atom, base)).toEqual([{ title: "Applications Open", url: officialUrl, publishedAt }]);
expect(parseSitemap(xml, config)).toEqual([allowedProgramUrl]);
expect(parseCalendar(ics, source)).toHaveLength(1);
expect(isRobotsAllowed(disallowRules, "/private/program")).toBe(false);
```

- [ ] **Step 2: Verify focused tests fail**

Run: `npm test -- tests/unit/non-ats-source-adapters.test.ts`

- [ ] **Step 3: Implement XML feed and sitemap parsing with Cheerio XML mode**

Resolve URLs against the official source, accept RSS 2.0 and Atom namespaces, enforce include/exclude patterns, limit candidate counts, and reject unknown domains.

- [ ] **Step 4: Implement iCalendar unfolding and qualifying-event filtering**

Parse iCalendar `VEVENT` summary, description, URL, start/end, and location, plus equivalent structured JSON event fields. Accept only application, research, funding, recruiting, hackathon, competition, conference, showcase, or selective workshop signals.

- [ ] **Step 5: Implement cached per-origin robots decisions**

Honor `User-agent: *` and `OpportunityMonitor`, longest matching allow/disallow paths, and fail closed for explicit disallow while treating missing robots as allowed.

- [ ] **Step 6: Run focused and security tests**

Run: `npm test -- tests/unit/non-ats-source-adapters.test.ts tests/unit/source-adapters.test.ts`

- [ ] **Step 7: Commit**

```bash
git add lib/sources/robots.ts lib/sources/feed.ts lib/sources/sitemap.ts lib/sources/calendar.ts tests/fixtures/program-feed.xml tests/fixtures/program-sitemap.xml tests/fixtures/program-calendar.ics tests/unit/non-ats-source-adapters.test.ts
git commit -m "add feed sitemap and calendar discovery"
```

### Task 7: Add source-kind dispatch and refresh cadence

**Files:**
- Create: `lib/sources/cadence.ts`
- Modify: `lib/sources/index.ts`
- Modify: `lib/sources/registry.ts`
- Modify: `lib/validation/schemas.ts`
- Modify: `app/api/admin/sources/route.ts`
- Modify: `app/api/admin/sources/[id]/route.ts`
- Test: `tests/unit/source-kind-dispatch.test.ts`
- Test: `tests/unit/source-cadence.test.ts`

**Interfaces:**
- Produces `getSourceAdapter(source)`, `isSourceDue(source, now)`, and `selectDueSources(sources, trigger, now)`.
- Legacy rows fall back to `sourceType`; manual refresh selects all enabled sources and cron selects due sources.

- [ ] **Step 1: Write failing dispatch and cadence tests**

```ts
expect(getSourceAdapter({ ...source, sourceKind: "rss" })).toBe(feedAdapter);
expect(isSourceDue({ ...source, refreshIntervalHours: 168, lastSuccessfulAt: sixDaysAgo }, now)).toBe(false);
expect(selectDueSources([source], "manual", now)).toEqual([source]);
```

- [ ] **Step 2: Run focused tests and verify failure**

Run: `npm test -- tests/unit/source-kind-dispatch.test.ts tests/unit/source-cadence.test.ts`

- [ ] **Step 3: Add adapters implementing the shared fetch interface and source-aware dispatch**

- [ ] **Step 4: Add cadence filtering and schema/API validation**

Cap crawl depth at 2, detail pages at 20, refresh interval at 24–720 hours, and allowed-domain/pattern arrays at 50 values.

- [ ] **Step 5: Run focused, source registry, and API type checks**

Run: `npm test -- tests/unit/source-kind-dispatch.test.ts tests/unit/source-cadence.test.ts tests/unit/source-registry.test.ts && npm run typecheck`

- [ ] **Step 6: Commit**

```bash
git add lib/sources/cadence.ts lib/sources/index.ts lib/sources/registry.ts lib/validation/schemas.ts app/api/admin/sources/route.ts 'app/api/admin/sources/[id]/route.ts' tests/unit/source-kind-dispatch.test.ts tests/unit/source-cadence.test.ts
git commit -m "add source kinds and refresh cadence"
```

### Task 8: Add controlled search discovery and seed queries

**Files:**
- Create: `lib/sources/search.ts`
- Create: `lib/search/queries.ts`
- Modify: `lib/sources/fetch.ts`
- Modify: `.env.example`
- Test: `tests/unit/search-discovery.test.ts`
- Test: `tests/unit/discovery-query-seeds.test.ts`

**Interfaces:**
- Produces `searchOfficialPages(query, config, fetcher): SearchCandidate[]`, `validateSearchCandidate`, and `DEFAULT_DISCOVERY_QUERIES`.
- Search candidates never become opportunities until the official page is fetched, detected, and normalized.

- [ ] **Step 1: Write failing tests using a fake Brave response and official-page fixture**

```ts
expect(candidates).toEqual([{ url: "https://innovation.mit.edu/fellowship", query: seed.query }]);
expect(validateSearchCandidate("https://unknown.example/program", seed).decision).toBe("review");
expect(DEFAULT_DISCOVERY_QUERIES.some((item) => item.query.includes("clinical innovation"))).toBe(true);
```

- [ ] **Step 2: Run tests and verify search behavior is absent**

Run: `npm test -- tests/unit/search-discovery.test.ts tests/unit/discovery-query-seeds.test.ts`

- [ ] **Step 3: Implement optional Brave provider requests**

Use `https://api.search.brave.com/res/v1/web/search`, `X-Subscription-Token`, a maximum of ten results, configured allowed domains, and no request when `SEARCH_PROVIDER` is `disabled` or the key is absent.

- [ ] **Step 4: Add all requested seed query themes with stable keys and profile association support**

- [ ] **Step 5: Run focused and fetch-policy tests**

Run: `npm test -- tests/unit/search-discovery.test.ts tests/unit/discovery-query-seeds.test.ts tests/unit/source-adapters.test.ts`

- [ ] **Step 6: Commit**

```bash
git add lib/sources/search.ts lib/search/queries.ts lib/sources/fetch.ts .env.example tests/unit/search-discovery.test.ts tests/unit/discovery-query-seeds.test.ts
git commit -m "add controlled official-source search"
```

### Task 9: Extend eligibility and category-aware scoring

**Files:**
- Create: `lib/eligibility/program.ts`
- Create: `lib/scoring/program.ts`
- Modify: `lib/eligibility/index.ts`
- Modify: `lib/scoring/index.ts`
- Modify: `lib/classification/index.ts`
- Test: `tests/unit/program-eligibility.test.ts`
- Test: `tests/unit/program-scoring.test.ts`

**Interfaces:**
- Produces `evaluateProgramEligibility(input, profile)` and `scoreProgramOpportunity(input, profile, now)`.
- Existing employment inputs continue through the current evaluator/scorer; non-employment categories use the program path.

- [ ] **Step 1: Write failing tests for current undergraduates, founders without degree requirements, citizenship/location contradictions, scholarship funding, healthcare/research/entrepreneurship fit, and application effort**

```ts
expect(evaluateProgramEligibility(undergradResearch, profile).status).toBe("eligible");
expect(evaluateProgramEligibility(founderProgram, profile).reasons).not.toContain("Degree required");
expect(scoreProgramOpportunity(scholarship, profile, now).breakdown.fundingValueScore).toBeGreaterThan(0);
expect(scoreProgramOpportunity(ineligible, profile, now).total).toBe(0);
```

- [ ] **Step 2: Run focused tests and verify missing program paths fail**

Run: `npm test -- tests/unit/program-eligibility.test.ts tests/unit/program-scoring.test.ts`

- [ ] **Step 3: Implement five-state eligibility with reasons and missing information**

Parse education, enrollment, founder/company stage, clinician/researcher, veteran/employee, citizenship, authorization, age, discipline, and geography facts. Map results back to existing UI labels.

- [ ] **Step 4: Implement 0–100 category-aware scoring**

Return total, fit, eligibility, urgency, strategic value, application effort, reasons, and concerns. Higher application effort score means more feasible. Preserve score-zero hard gates.

- [ ] **Step 5: Run focused and all existing eligibility/scoring/classification tests**

Run: `npm test -- tests/unit/program-eligibility.test.ts tests/unit/program-scoring.test.ts tests/unit/eligibility.test.ts tests/unit/scoring.test.ts tests/unit/classification.test.ts tests/unit/score-range-validation.test.ts`

- [ ] **Step 6: Commit**

```bash
git add lib/eligibility/program.ts lib/scoring/program.ts lib/eligibility/index.ts lib/scoring/index.ts lib/classification/index.ts tests/unit/program-eligibility.test.ts tests/unit/program-scoring.test.ts
git commit -m "score nontraditional programs by category"
```

### Task 10: Extend program identity, provenance, and change detection

**Files:**
- Create: `lib/programs/identity.ts`
- Modify: `lib/deduplication/index.ts`
- Modify: `lib/deduplication/provenance.ts`
- Modify: `lib/refresh/change-detection.ts`
- Test: `tests/unit/program-identity.test.ts`
- Test: `tests/unit/opportunity-provenance.test.ts`

**Interfaces:**
- Produces `createProgramIdentityKey`, cohort-aware lookup values, URL-role provenance, and change reasons for opened, reopened, deadline extended, eligibility changed, and cohort changed.

- [ ] **Step 1: Write failing tests for overview/application consolidation and reopened cohorts**

```ts
expect(createProgramIdentityKey(overview)).toBe(createProgramIdentityKey(applicationPage));
expect(classifyOpportunityChange(previous, reopened).type).toBe("reopened");
expect(provenance.urlRole).toBe("application");
```

- [ ] **Step 2: Verify focused tests fail**

Run: `npm test -- tests/unit/program-identity.test.ts tests/unit/opportunity-provenance.test.ts tests/unit/refresh-change-detection.test.ts`

- [ ] **Step 3: Implement program family/cohort identity and URL roles**

Canonical/app URL lookup remains first, followed by program identity, versioned key, and legacy key. Same-URL new cohorts materially update the row and create review when tracking refers to an older cycle.

- [ ] **Step 4: Extend content hashes and material-change reasons to structured program fields**

- [ ] **Step 5: Run focused and all dedupe/change tests**

Run: `npm test -- tests/unit/program-identity.test.ts tests/unit/deduplication.test.ts tests/unit/opportunity-provenance.test.ts tests/unit/refresh-change-detection.test.ts`

- [ ] **Step 6: Commit**

```bash
git add lib/programs/identity.ts lib/deduplication/index.ts lib/deduplication/provenance.ts lib/refresh/change-detection.ts tests/unit/program-identity.test.ts tests/unit/opportunity-provenance.test.ts
git commit -m "deduplicate multi-page program cycles"
```

### Task 11: Extract a shared persistence path and integrate source groups

**Files:**
- Create: `lib/refresh/persist-opportunity.ts`
- Create: `lib/refresh/source-result.ts`
- Modify: `lib/refresh/index.ts`
- Modify: `lib/refresh/summary.ts`
- Test: `tests/unit/refresh-program-persistence.test.ts`
- Test: `tests/unit/refresh-source-isolation.test.ts`

**Interfaces:**
- Produces `persistOpportunityDraft(database, draft, context)` returning `{ opportunity, changeType, notificationCandidate, reviewItems }`.
- Produces per-source result recording and kind-grouped run summary.

- [ ] **Step 1: Write failing store-backed tests for new, duplicate, unchanged, reopened, rejected, review-only, and isolated failure cases**

```ts
expect(await persistOpportunityDraft(store, draft, context)).toMatchObject({ changeType: "new" });
expect(second.changeType).toBe("unchanged");
expect(runAfterFailure.completedSources).toContain("Healthy source");
```

- [ ] **Step 2: Run focused tests and verify the shared path is missing**

Run: `npm test -- tests/unit/refresh-program-persistence.test.ts tests/unit/refresh-source-isolation.test.ts`

- [ ] **Step 3: Move normalized upsert behavior from `runRefresh` into the shared persistence unit**

Preserve current tracking fields, source preference, stale behavior, scoring, provenance, and notifications. Persist structured fields, score events, and review items only when applicable.

- [ ] **Step 4: Make `runRefresh` select due sources, dispatch by kind, record source results, and stale-check only successful sources**

- [ ] **Step 5: Run focused and all refresh/provenance tests**

Run: `npm test -- tests/unit/refresh-program-persistence.test.ts tests/unit/refresh-source-isolation.test.ts tests/unit/refresh-summary.test.ts tests/unit/refresh-change-detection.test.ts tests/unit/opportunity-provenance.test.ts`

- [ ] **Step 6: Commit**

```bash
git add lib/refresh/persist-opportunity.ts lib/refresh/source-result.ts lib/refresh/index.ts lib/refresh/summary.ts tests/unit/refresh-program-persistence.test.ts tests/unit/refresh-source-isolation.test.ts
git commit -m "integrate nontraditional source groups"
```

### Task 12: Add missed-opportunity reporting and review creation

**Files:**
- Create: `lib/missed-opportunities/index.ts`
- Create: `app/api/opportunities/report-missed/route.ts`
- Modify: `lib/validation/schemas.ts`
- Test: `tests/unit/missed-opportunities.test.ts`
- Test: `tests/unit/report-missed-route.test.ts`

**Interfaces:**
- Produces `reportMissedOpportunity(input, dependencies)` and protected POST response `{ opportunityId, missedId, alreadyKnown, reviewItemId }`.
- Reuses Task 11 persistence; submitted social/newsletter URL is discovery evidence, while stored authoritative URLs come from the official page.

- [ ] **Step 1: Write failing service and route tests**

```ts
expect(result.alreadyKnown).toBe(false);
expect(result.sourceGap).toBe("official_domain_not_monitored");
expect(result.reviewItemId).toBeTruthy();
expect((await unauthorizedResponse()).status).toBe(401);
```

- [ ] **Step 2: Verify tests fail**

Run: `npm test -- tests/unit/missed-opportunities.test.ts tests/unit/report-missed-route.test.ts`

- [ ] **Step 3: Implement protected URL validation, official fetch/normalization, persistence, gap analysis, and review creation**

Accepted `discoveredVia` values are `instagram`, `newsletter`, `social`, `manual`, and `other`; notes are capped at 2,000 characters.

- [ ] **Step 4: Run focused, auth, and security tests**

Run: `npm test -- tests/unit/missed-opportunities.test.ts tests/unit/report-missed-route.test.ts tests/unit/cron-auth.test.ts`

- [ ] **Step 5: Commit**

```bash
git add lib/missed-opportunities/index.ts app/api/opportunities/report-missed/route.ts lib/validation/schemas.ts tests/unit/missed-opportunities.test.ts tests/unit/report-missed-route.test.ts
git commit -m "add missed opportunity feedback"
```

### Task 13: Add notification reasons and duplicate suppression

**Files:**
- Create: `lib/notifications/fingerprint.ts`
- Modify: `lib/notifications/selection.ts`
- Modify: `lib/notifications/index.ts`
- Test: `tests/unit/notification-fingerprint.test.ts`
- Modify: `tests/unit/notification-selection.test.ts`

**Interfaces:**
- Produces `notificationReason(candidate)`, `createNotificationFingerprint(candidate, reason)`, and history-aware selection.
- Notification storage is consulted before email/Discord delivery and written only after successful delivery or intentional no-channel recording policy.

- [ ] **Step 1: Write failing tests for fellowship, research, accelerator, scholarship, priority deadline, opened/reopened, and multi-source duplicate cases**

```ts
expect(notificationReason(fellowship)).toBe("new_high_match_fellowship");
expect(createNotificationFingerprint(left, reason)).toBe(createNotificationFingerprint(rediscovered, reason));
expect(selectWithHistory([rediscovered], history)).toEqual([]);
```

- [ ] **Step 2: Verify focused tests fail**

Run: `npm test -- tests/unit/notification-fingerprint.test.ts tests/unit/notification-selection.test.ts`

- [ ] **Step 3: Implement reason selection, richer message content, and stored fingerprint filtering**

- [ ] **Step 4: Run notification and change-detection tests**

Run: `npm test -- tests/unit/notification-fingerprint.test.ts tests/unit/notification-selection.test.ts tests/unit/refresh-change-detection.test.ts`

- [ ] **Step 5: Commit**

```bash
git add lib/notifications/fingerprint.ts lib/notifications/selection.ts lib/notifications/index.ts tests/unit/notification-fingerprint.test.ts tests/unit/notification-selection.test.ts
git commit -m "deduplicate program notifications"
```

### Task 14: Expand curated sources, queries, and registry tests

**Files:**
- Modify: `lib/sources/registry.ts`
- Modify: `lib/search/queries.ts`
- Create or modify: `tests/fixtures/official-program-*.html`
- Modify: `tests/unit/source-registry.test.ts`
- Modify: `tests/unit/discovery-query-seeds.test.ts`

**Interfaces:**
- Adds specific official program/listing/feed endpoints for the requested university, biomedical, government, and entrepreneurship organizations.
- Definitions include source kind, parser, allowed domains, patterns, cadence, priority, hints, limits, and default enablement.

- [ ] **Step 1: Research and verify official endpoints and automated-access suitability**

Record direct official URLs only. Reject university roots, third-party reposts, authentication, CAPTCHA, or disallowed sources.

- [ ] **Step 2: Add failing registry expectations for every approved organization group**

```ts
expect(CURATED_SOURCES.some((source) => source.company === "Cornell Tech" && source.sourceKind === "listing_page")).toBe(true);
expect(CURATED_SOURCES.every((source) => source.allowedDomains.length > 0)).toBe(true);
expect(CURATED_SOURCES.every((source) => new URL(source.sourceUrl).pathname !== "/")).toBe(true);
```

- [ ] **Step 3: Add source definitions disabled by default unless fixture-verified and reachable**

- [ ] **Step 4: Add representative fixtures and enable only passing sources**

- [ ] **Step 5: Run registry, query, adapter, and fixture tests**

Run: `npm test -- tests/unit/source-registry.test.ts tests/unit/discovery-query-seeds.test.ts tests/unit/program-page-source.test.ts tests/unit/listing-page-source.test.ts tests/unit/non-ats-source-adapters.test.ts`

- [ ] **Step 6: Commit**

```bash
git add lib/sources/registry.ts lib/search/queries.ts tests/fixtures tests/unit/source-registry.test.ts tests/unit/discovery-query-seeds.test.ts
git commit -m "expand official program coverage"
```

### Task 15: Add discovery admin APIs and UI

**Files:**
- Create: `app/api/admin/discovery-queries/route.ts`
- Create: `app/api/admin/review-items/route.ts`
- Create: `app/api/admin/missed-opportunities/route.ts`
- Create: `app/admin/discovery/page.tsx`
- Create: `components/admin/discovery-workspace.tsx`
- Modify: `components/admin/source-manager.tsx`
- Modify: `app/admin/sources/page.tsx`
- Modify: `app/admin/refresh-runs/page.tsx`
- Modify: `app/admin/page.tsx`
- Modify: `components/layout/app-shell.tsx`
- Modify: `app/api/opportunities/route.ts`
- Modify: `components/opportunities/opportunity-explorer.tsx`
- Test: `tests/unit/discovery-admin.test.ts`

**Interfaces:**
- Protected APIs list/update query enablement, review status/resolution, missed coverage, and source-kind metrics.
- UI provides a missed URL form, review queue, query controls, coverage metrics, and source-kind health.

- [ ] **Step 1: Write failing API validation and authorization tests**

```ts
expect((await unauthenticatedQueries()).status).toBe(401);
expect(queryPatchSchema.safeParse({ enabled: true, refreshIntervalHours: 168 }).success).toBe(true);
expect(reviewPatchSchema.safeParse({ status: "resolved", resolutionNotes: "Added source" }).success).toBe(true);
```

- [ ] **Step 2: Run focused tests and verify routes/schemas are absent**

Run: `npm test -- tests/unit/discovery-admin.test.ts`

- [ ] **Step 3: Implement protected APIs with strict allowlists and bounded pagination**

- [ ] **Step 4: Build the discovery workspace and extend source/refresh views**

Use existing cards, tables, badges, dialogs, forms, API helpers, responsive layout, and administrator navigation. Display confidence and review state without exposing private notes publicly.

Add optional public opportunity query filters for validated category and subtype values, and expose them in the existing explorer without removing the legacy opportunity-type filter.

- [ ] **Step 5: Run focused tests, type checking, linting, and build**

Run: `npm test -- tests/unit/discovery-admin.test.ts && npm run typecheck && npm run lint && npm run build`

- [ ] **Step 6: Commit**

```bash
git add app/api/admin/discovery-queries/route.ts app/api/admin/review-items/route.ts app/api/admin/missed-opportunities/route.ts app/admin/discovery/page.tsx components/admin/discovery-workspace.tsx components/admin/source-manager.tsx app/admin/sources/page.tsx app/admin/refresh-runs/page.tsx app/admin/page.tsx components/layout/app-shell.tsx app/api/opportunities/route.ts components/opportunities/opportunity-explorer.tsx tests/unit/discovery-admin.test.ts
git commit -m "add discovery review workspace"
```

### Task 16: Document, migrate, verify, and launch

**Files:**
- Modify: `README.md`
- Modify: `.env.example`
- Modify: `docs/superpowers/specs/2026-08-04-nontraditional-opportunity-discovery-design.md`
- Modify: this plan to check completed steps

**Interfaces:**
- Produces deployable source main, verified additive production migration, healthy production refresh, and matching `ROROBROWNS` tree.

- [ ] **Step 1: Update documentation**

Document source kinds, structured fields, missed reporting, discovery admin, optional Brave configuration, cadence, robots behavior, migrations/rollbacks, safe source enablement, and intentionally excluded sources.

- [ ] **Step 2: Run the complete local verification suite**

Run: `npm test && npm run typecheck && npm run lint && npm run build && git diff --check`

Expected: every test passes, typecheck and lint exit 0, Next.js production build completes, and diff check reports no whitespace errors.

- [ ] **Step 3: Audit the diff for secrets and migration destructiveness**

Run: `git diff origin/main -- . ':!package-lock.json' | rg -n '(DATABASE_URL=.+|AUTH_SECRET=.+|API_KEY=.+|DROP TABLE (opportunities|sources)|DROP COLUMN)'`

Expected: no real secret values and no destructive operation against pre-existing tables/columns.

- [ ] **Step 4: Apply migrations to the configured Neon database**

Run: `npm run db:migrate`

Verify existing opportunity/application/source counts remain stable and new tables/columns exist. Stop before deployment if the configured database cannot be backed up or branched safely.

- [ ] **Step 5: Push the branch, open a draft PR, wait for GitHub CI and Vercel preview, then mark ready and merge**

PR body lists migrations, compatibility, new adapters, safety, environment variables, validation, and rollout.

- [ ] **Step 6: Verify production deployment and manually run one administrator refresh**

Confirm source-kind counts, errors, review items, missed reporting, duplicate suppression, and the 4:00 AM Eastern label. Do not enable search without a configured provider key.

- [ ] **Step 7: Mirror the merged source tree to `Kevin-rgbi/ROROBROWNS` through a CI-verified PR**

Compare source and target Git tree hashes after merge.

- [ ] **Step 8: Commit final documentation if production findings changed it**

```bash
git add README.md .env.example docs/superpowers/specs/2026-08-04-nontraditional-opportunity-discovery-design.md docs/superpowers/plans/2026-08-04-nontraditional-opportunity-discovery.md
git commit -m "document expanded opportunity discovery"
```
