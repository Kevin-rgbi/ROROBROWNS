# Nontraditional Opportunity Discovery Expansion Design

**Date:** 2026-08-04  
**Status:** Approved direction; awaiting written-spec review

## Objective

Extend Opportunity Monitor from an ATS-centered scanner into a broader, registry-first opportunity discovery system. The application must discover official fellowships, research programs, accelerators, founder programs, university innovation programs, scholarships, grants, competitions, conferences, leadership programs, and government student programs without weakening existing internship and job discovery.

The extension remains inside the current Next.js, PostgreSQL/Neon, Drizzle, adapter, normalization, scoring, deduplication, notification, and Vercel Cron architecture. It does not introduce a generic crawler or a parallel ingestion service.

## Existing Architecture Found

The repository already provides a strong base for this work:

1. `greenhouse`, `lever`, `ashby`, `custom-json`, and `custom-html` adapters share the `SourceAdapter` interface.
2. L’SPACE uses a specialized parser behind the custom HTML adapter.
3. A code-owned registry synchronizes 37 curated official sources without overwriting administrator enablement or source health.
4. The custom HTML path already performs bounded official index/detail discovery and deterministic application-link selection, with Qwen used only for ambiguous links.
5. Normalization, eligibility, classification, 0–100 scoring, canonical URL and hash deduplication, multi-source provenance, stale handling, retry/throttling, and isolated source errors already run inside `runRefresh`.
6. PostgreSQL stores normalized opportunities, sources, refresh runs, refresh errors, keywords, notification settings, search profiles, resume reviews, and application tracking.
7. Resend and Discord notifications already select new, reopened, or materially changed high-value opportunities.
8. The existing cron routes target 4:00 AM `America/New_York` through two UTC schedules and a shared timezone gate.

The principal gaps are richer program data, explicit non-ATS source kinds, reusable RSS/sitemap/calendar discovery, controlled search discovery, category-aware scoring, missed-opportunity feedback, per-source-kind cadence, and review/observability workflows.

## Approaches Considered

### 1. Additive extension of the current pipeline — selected

Add nullable columns and additive operational tables, preserve legacy fields, extend the adapter registry, and route every discovery mode through the existing normalization and refresh pipeline.

This approach preserves tracking history, keeps one source of truth, reuses current security and operations, and allows sources to be enabled gradually. It requires careful compatibility mapping but has the lowest architectural and migration risk.

### 2. Store all new program facts in a single JSON document

This would minimize migrations and speed initial ingestion. It was rejected as the primary model because deadlines, category filters, review queues, notification selection, and admin reporting need indexed, queryable fields. JSON remains appropriate for parser evidence and extensible metadata, not for every core fact.

### 3. Create a separate crawler/search service

This could isolate long-running discovery work but would duplicate source configuration, normalization, observability, credentials, deduplication, and deployment. It conflicts with the requirement to preserve the current cron route and is intentionally out of scope.

## Compatibility Principles

- Existing opportunity rows, application statuses, private notes, discovery dates, score history where practical, source enablement, refresh history, and integrations remain intact.
- Existing ATS adapters and employment scoring retain their current behavior unless a shared bug fix is required.
- All migrations are additive. No existing column is dropped, renamed, or made more restrictive.
- Existing `opportunity_type` and `source_type` PostgreSQL enums remain untouched to avoid risky enum rewrites and difficult rollbacks.
- New categories, subtypes, and source kinds use validated text fields. Legacy enum fields continue serving existing code and records.
- New source definitions start disabled unless their official endpoint is reachable, terms permit access, and fixture-backed parsing succeeds.

## Data Model

### Opportunity category and subtype

Add nullable validated text fields to `opportunities`:

- `category`: `employment`, `research`, `entrepreneurship`, `education`, `funding`, `competition`, `conference`, `leadership`, `government`, or `other`.
- `subtype`: validated values including `internship`, `job`, `fellowship`, `reu`, `research_program`, `accelerator`, `incubator`, `venture_studio`, `founder_program`, `scholarship`, `grant`, `hackathon`, `pitch_competition`, `conference`, `event`, `leadership_program`, `student_ambassador`, `innovation_program`, `educational_program`, `showcase`, `government_program`, and `other`.

The existing `opportunityType` enum remains populated for backward compatibility. A compatibility mapper translates the new subtype into the closest legacy type when writing a row.

### Program dates and application state

Add nullable fields:

- `applicationOpenDate`
- `applicationDeadline`
- `priorityDeadline`
- `rollingAdmissions`
- `programStartDate`
- `programEndDate`
- `interviewDate`
- `infoSessionDate`
- `cohortName`
- `cohortYear`
- `programApplicationState`: `open`, `opening_soon`, `expression_of_interest`, `rolling`, `closed`, or `uncertain`
- `parsedDates`: JSON array of `{ value, type, confidence, sourceText }`

The legacy `deadline` remains the primary final application deadline for existing queries. `applicationDeadline` mirrors it for new records, while `priorityDeadline`, interview, information-session, and program dates remain separate and can never overwrite it.

### Commitment, value, and requirements

Add nullable fields:

- `commitmentHoursPerWeek`
- `programDurationText`
- `compensationType`
- `stipendAmount`
- `prizeAmount`
- `fundingAmount`
- `applicationFee`
- `contactInformation`
- `requiresResume`
- `requiresCv`
- `requiresEssay`
- `requiresRecommendation`
- `requiresPortfolio`
- `requiresVideo`
- `requiresTranscript`

Money fields use text rather than numeric values because official programs frequently publish ranges, non-dollar currencies, tuition coverage, travel allowances, or conditional awards. Parsed normalized amounts may be added later without discarding source wording.

### Eligibility and program fit

Add nullable structured fields:

- `eligibilitySummary`
- `educationLevels` JSON string array
- `eligibleGraduationYears` JSON number array
- `citizenshipRequirement`
- `visaSponsorship`
- `ageRequirement`
- `careerStage` JSON string array
- `disciplineTags` JSON string array
- `sectorTags` JSON string array
- `locationType`
- `geographicRestrictions` JSON string array
- `eligibilityResult` JSON object containing status, reasons, missing information, and confidence

The existing eligibility text, freshman/sophomore flags, graduation-year fields, and hard filters remain populated for employment compatibility.

### URLs and discovery provenance

Add nullable opportunity fields:

- `officialApplicationUrl`
- `officialProgramUrl`
- `discoveryUrl`
- `initialDiscoveryChannel`
- `discoveryQuery`
- `discoverySourceId`
- `parserConfidence`
- `scoreBreakdown` JSON

Legacy `applyUrl`, `sourceUrl`, and `canonicalUrl` remain required and are populated from these richer URL roles.

Extend `opportunity_sources` additively with:

- `discoveryChannel`
- `referringUrl`
- `discoveryQuery`
- `urlRole`: `overview`, `application`, `expression_of_interest`, `registration`, `cohort`, `announcement`, or `other`
- `parserConfidence`

This allows one opportunity to retain its overview, application, cohort, and announcement pages without producing duplicate opportunities.

## Source Configuration

Keep the existing `sourceType` enum as the legacy fetch format and add validated fields to `sources`:

- `sourceKind`: `greenhouse`, `lever`, `ashby`, `custom_json`, `custom_html`, `program_page`, `listing_page`, `rss`, `sitemap`, `calendar`, `newsroom`, or `search_query`
- `organization`
- `parser`
- `categoryHints` JSON string array
- `keywordHints` JSON string array
- `allowedDomains` JSON string array
- `includePatterns` JSON string array
- `excludePatterns` JSON string array
- `crawlDepth`
- `detailPageLimit`
- `refreshIntervalHours`
- `metadata` JSON object

The existing `company`, `sourceUrl`, `priority`, enablement, last-check timestamps, and failure counter remain operational. Registry synchronization updates code-owned identity and parsing metadata without changing administrator enablement or health.

`getSourceAdapter` becomes source-kind aware. Existing rows with no `sourceKind` continue dispatching by `sourceType`; newly configured rows dispatch by `sourceKind`, with `newsroom` delegating to RSS or listing behavior according to parser metadata.

Default cadence:

- ATS, program pages, RSS/newsrooms, and stale validation: 24 hours
- university listings, sitemaps, and calendars: 48 hours unless overridden
- controlled search queries: 168 hours

A source is due when it has never succeeded or its configured interval has elapsed. Manual refresh may request all enabled sources, while scheduled refresh processes only due sources.

## Adapter Architecture

### Program-page adapter

Promote and extend the existing official-detail parser into a reusable program-page adapter. Deterministic extraction runs in this order:

1. JSON-LD and embedded structured data
2. Open Graph and document metadata
3. headings and labeled sections
4. definition lists and tables
5. date, eligibility, funding, commitment, and requirement signal rules
6. official application and registration links already present on the page

The adapter returns a normalized draft plus extraction evidence and confidence. Qwen is invoked only when deterministic extraction leaves material ambiguity in classification, field meaning, or link selection. Qwen receives bounded official-page text and discovered links, returns schema-validated data, and cannot invent a URL.

### Listing-page adapter

Extend the existing official index/detail path with source-level include/exclude rules, allowed domains, and crawl limits. It discovers candidate detail URLs, rejects navigation and archive content, canonicalizes URLs, fetches at most the configured detail limit, and hands each detail page to the program-page adapter.

Cross-domain detail links are allowed only when the target domain is explicitly listed, such as a university program linking to an official application portal.

### RSS and newsroom adapters

Parse official RSS 2.0 and Atom feeds. Each entry is first treated as a discovery signal. The official linked page must pass opportunity detection and program-page normalization before ingestion. Newsroom sources reuse the RSS adapter when a feed exists and the listing adapter otherwise.

### Sitemap adapter

Parse bounded official XML sitemaps and sitemap indexes. A source must provide include patterns and may provide exclusions. The adapter never walks an unrestricted university domain. Candidate pages are limited per run, ordered by last-modified date when available, and normalized through the program-page adapter.

### Calendar adapter

Support official iCalendar feeds, structured event JSON, and approved HTML calendars. Store only application-relevant information sessions, recruiting events, hackathons, competitions, conferences, showcases, or selective workshops. A generic campus event without career, research, funding, selection, or application value is rejected.

### Controlled search-query adapter

Use a provider boundary with an initial optional Brave Search API implementation. Configuration:

- `SEARCH_PROVIDER=disabled|brave`
- `BRAVE_SEARCH_API_KEY` when Brave is enabled

The adapter executes only predefined database-backed queries associated with a search profile. It restricts results to configured official domains or approved organizations, validates the result URL through the existing SSRF policy, fetches the official page, and normalizes only that page. Search snippets are never stored as authoritative opportunity content.

Previously unknown domains enter the review queue instead of being ingested. Search sources skip cleanly, with an observable configuration status, when the provider is disabled or missing credentials.

## Opportunity Detection

Create a deterministic detector that combines positive application/program signals, negative archive/news signals, official-domain evidence, and current-cycle evidence.

An ingestible page must have at least one of:

- a verified application or expression-of-interest URL
- a future application deadline
- explicit rolling admissions
- an active registration page for a qualifying event
- an official statement that applications will open within a recognizable upcoming cycle

Past-cohort recaps, alumni profiles, generic news, course catalogs, expired archives, unofficial reposts, and social-only posts without an official page are rejected.

The detector returns `accept`, `review`, or `reject`, reason codes, and confidence. Low-confidence accepted candidates enter review before notifications.

## Date Extraction

Replace the single broad deadline assumption for program pages with labeled date extraction. Supported meanings are application open, final application deadline, priority deadline, interview, information session, program start, and program end.

Rules distinguish wording such as “priority review,” “guaranteed review,” “interviews planned,” “reserve the date,” “deadline extended,” “applications reopen,” and rolling admissions. An interview, webinar, or program date can never populate the final deadline field.

Each parsed date retains its source text and confidence. Ambiguous yearless dates are anchored only when the surrounding cohort or page metadata provides a defensible year; otherwise they enter review.

## Eligibility

Extend the current evaluator with founder, researcher, clinician, veteran, employee, citizenship, age, enrollment, company-stage, discipline, and location requirements.

Internal status values are `eligible`, `likely_eligible`, `uncertain`, `likely_ineligible`, and `ineligible`. A compatibility mapper preserves the existing four UI labels until the UI is updated.

Hard contradictions continue to gate scoring. Missing degree information is not a rejection when current students are permitted or no degree requirement is stated. Every result includes reasons and missing information suitable for display and review.

## Category-Aware Scoring

Keep the current employment score path unchanged. Add a program score path selected by category/subtype. Both produce a 0–100 total and existing `ScoreReason` rows.

Program scoring dimensions are:

- technical, healthcare, research, entrepreneurship, leadership, and education fit: 30
- career-stage and eligibility fit: 20
- strategic value from network, brand, mentorship, outputs, and selectivity: 20
- funding, stipend, prize, travel, or participant support: 10
- geographic and schedule compatibility: 10
- urgency and active-cycle confidence: 5
- application-effort adjustment: 5

The structured `scoreBreakdown` stores fit, eligibility, urgency, strategic value, application effort, reasons, and concerns. Eligibility contradictions and student-incompatible commitments remain score-zero gates.

`applicationEffortScore` is a feasibility score: a higher value means the application is reasonably achievable before its deadline. Essays, recommendations, portfolios, videos, transcripts, and fees may lower this component but never independently make an opportunity ineligible.

## Deduplication

Preserve canonical URL, application URL, legacy SHA-256, and versioned dedupe lookup. Add a program identity key based on normalized organization, title, cohort year, category, and location.

Overview, application, expression-of-interest, webinar, and cohort URLs attach as provenance to one opportunity. Separate records are created only when the program, cohort, location, or application decision is genuinely distinct. Existing application tracking and private notes always win during merges.

If the same official program URL opens a new cohort, the existing row is materially updated and marked reopened, while user tracking remains preserved. A review item is created when a previously submitted or completed application status may refer to the older cycle. A genuinely distinct cohort URL may create a new row through the cohort-aware identity key.

## Missed-Opportunity Feedback

Add an administrator-protected `POST /api/opportunities/report-missed` route accepting an official URL, discovery channel, and optional notes.

The route:

1. validates authorization and the submitted URL with the existing SSRF policy
2. fetches and normalizes the official page
3. deduplicates it through the normal pipeline
4. records whether it was already known
5. creates a `missed_opportunities` record
6. identifies the likely source/domain/query gap
7. creates or links a review item with a suggested registry/query action

`missed_opportunities` stores the opportunity reference, submitted URL, discovery channel, reason missed, source gap, suggested fix, submission time, resolution time, and resolution notes. Metrics are derived by month, category, channel, domain, and resolution outcome.

Social media and newsletters are discovery channels only. They never become the authoritative source URL when an official page can be located.

## Review and Operational Tables

Add these tables:

- `discovery_queries`: configurable query, search-profile association, allowed domains, enablement, cadence, priority, and performance counters
- `missed_opportunities`: missed-discovery feedback and resolution
- `discovery_review_items`: classification, domain, date, eligibility, duplicate, and expired-cohort review queue
- `refresh_source_results`: per-run source kind, duration, discovered/new/updated/skipped counts, parser confidence, and status
- `notification_events`: opportunity, reason, channel, content fingerprint, and delivery timestamp for duplicate suppression
- `opportunity_score_events`: material score changes with total, structured breakdown, reasons, and timestamp

All foreign keys use cascade or set-null behavior appropriate to preserving operational history. Each migration has a rollback that drops only newly introduced tables and columns.

## Notifications

Continue using Resend and Discord. Add reason codes for high-match fellowships, research programs, accelerators/founder programs, scholarships/grants, competitions, approaching final or priority deadlines, newly opened applications, expression-of-interest availability, reopened programs, deadline extensions, eligibility changes, and newly covered missed sources.

Messages include organization, title, category, score, eligibility status, deadline, match reason, application requirements, and official URL. `notification_events` prevents repeated delivery for the same opportunity, reason, and material content fingerprint, including rediscovery through multiple sources.

## Refresh and Cron Flow

Keep `/api/cron/refresh`, the standard-time companion route, 4:00 AM New York gate, global database lock, concurrency limit, request policy, and failure isolation.

Within `runRefresh`:

1. synchronize registry definitions and seed queries
2. select enabled sources whose cadence is due
3. process ATS sources
4. process official program and listing sources
5. process RSS, newsroom, sitemap, and calendar sources
6. process due search queries weekly when configured
7. normalize, detect, classify, deduplicate, score, and persist through one shared path
8. perform stale checks only for successfully refreshed sources
9. select deduplicated notifications
10. persist run, source-kind, review, and notification outcomes

A single source, page, feed item, Qwen call, or search query failure is recorded and isolated. Deployment-wide configuration or database failures fail the run.

## Admin Experience

Extend existing administrator views instead of creating a second console:

- source manager: source kind, organization, cadence, parser, patterns, allowed domains, confidence, average response time, counts, and failure streak
- refresh history: counts and timing grouped by source kind
- review queue: unknown domains, ambiguous classification/dates/eligibility, possible duplicates, and possible new cohorts
- missed opportunity form and coverage metrics
- search query manager with profile association, allowed domains, enablement, cadence, and useful-result counts

Application tracking, private notes, keyword management, resume review, and notification settings remain unchanged.

## Curated Registry and Query Seeds

Expand the current registry with specific official program, research-office, innovation-center, accelerator, scholarship, and government pages from the institutions named in the request. Root university homepages are prohibited as crawl targets.

Before enablement, each source must have:

- an official HTTPS endpoint
- a documented source kind and allowed domains
- bounded include/exclude behavior where applicable
- an accessible fixture or captured response
- a passing parser test
- no authentication, CAPTCHA, or stated prohibition on automated access

Seed the requested AI, healthcare, biomedical innovation, cancer research, student founder, NASA, NIH, NSF, New York, and university innovation queries into `discovery_queries`. They remain configurable and run only when the search provider is enabled.

## Safety and Compliance

- `fetchWithPolicy` remains the only HTTP boundary and retains SSRF protection, timeouts, retries, pacing, redirect checks, descriptive user agent, and no-store behavior.
- Add cached robots.txt evaluation for listing, sitemap, and detail crawling. A disallow response prevents the fetch and creates an operational record.
- Never access authenticated pages, private pages, CAPTCHA-protected pages, or prohibited social content.
- Never crawl unrestricted university domains.
- Never let Qwen invent links, dates, eligibility rules, or source content.
- Sanitize and normalize all stored HTML/text before display.
- Protect missed-report and review APIs with the existing administrator authorization boundary.

## Testing

Use fixture-backed test-first development. Required regression coverage includes all 15 cases in the request:

1. expression of interest plus later full deadline
2. priority plus final deadline
3. interview date not treated as deadline
4. undergraduate research eligibility
5. founder accelerator with no degree requirement
6. scholarship award without salary
7. official page reached from an Instagram signal
8. listing with multiple program links
9. overview/application duplicate consolidation
10. past-cohort recap rejection
11. rolling applications
12. JavaScript or redirect-markup application link
13. manually reported missed opportunity
14. isolated source failure
15. expired program opening a new cohort

Also test RSS/Atom, sitemap limits and patterns, calendar filtering, search-domain validation, cadence selection, migration compatibility, review creation, program identity keys, category score paths, notification deduplication, and robots decisions.

No unit test calls a live source or search provider.

## Rollout and Deployment

Implementation may use several small commits and migrations but launches as one backward-compatible release:

1. apply additive schema and operational tables to a Neon branch and verify existing row counts and tracking data
2. deploy compatibility code with all new network source kinds disabled
3. backfill category/subtype and legacy URL mappings without changing user tracking
4. enable fixture-verified program/listing/RSS/sitemap/calendar sources in bounded groups
5. configure search credentials and enable weekly approved queries if desired
6. run a manual production refresh and inspect per-kind results, review items, duplicate consolidation, and notification selection
7. confirm the existing 4:00 AM New York scheduled refresh remains healthy
8. mirror the final source tree into `ROROBROWNS`

New optional environment variables:

- `SEARCH_PROVIDER`, default `disabled`
- `BRAVE_SEARCH_API_KEY`, required only when `SEARCH_PROVIDER=brave`

Existing database, Auth.js, Qwen/AI Gateway, Resend, Discord, cron, and application URL variables remain unchanged.

## Intentionally Out of Scope

- a generic internet crawler
- direct ingestion of social posts or newsletters as authoritative records
- scraping search-engine result pages without an API
- authenticated, private, CAPTCHA-protected, or disallowed pages
- browser automation for sites that require JavaScript interaction to apply
- automatic administrator approval of unknown domains or low-confidence records
- replacing PostgreSQL, the current cron routes, Qwen, Resend, Discord, or existing ATS adapters
- creating separate records for webinars or expression-of-interest forms when they belong to an existing program

## Acceptance Criteria

The launch is complete when:

- all existing ATS, application tracking, private note, source setting, and notification behavior remains intact
- new official program, listing, RSS, sitemap, calendar, and configured search sources flow through the shared pipeline
- structured program fields and date meanings persist correctly
- category-aware eligibility and scoring produce explainable results
- missed opportunities create normalized records, gap analysis, and review items
- multi-page and multi-channel discoveries consolidate into one opportunity
- source-kind cadence and failures are observable and isolated
- notification fingerprints suppress duplicates
- all fixture tests, type checking, linting, production build, migration verification, CI, and production smoke checks pass
- source and `ROROBROWNS` repositories contain the same released application tree
