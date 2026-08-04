# Curated Opportunity Cron Expansion Design

**Date:** 2026-08-03
**Status:** Approved for implementation

## Objective

Expand the existing Opportunity Monitor so its daily refresh discovers high-value official opportunities in software, AI/data, computational biomedical research, cancer research, government programs, university research, fellowships, scholarships, conferences, and technical student programs. Preserve the existing Next.js application, Neon/PostgreSQL storage, source-adapter boundary, scoring explanations, eligibility gates, deduplication, application tracking, notifications, and Vercel deployment.

The scanner remains deterministic and must work without a paid search provider.

## Existing System Summary

1. **Source adapters:** `greenhouse`, `lever`, `ashby`, `custom-json`, and `custom-html`; L’SPACE is handled as a specialized path within the custom HTML adapter.
2. **Normalized opportunity model:** `OpportunityInput` and the `opportunities` table store organization, title, description, location, remote status, program type and term, structured eligibility facts, deadline and posting dates, official URLs, score and score reasons, application tracking, private notes, and freshness state.
3. **Cron:** Vercel calls `GET /api/cron/refresh`; the route authenticates with `CRON_SECRET`, uses a five-minute maximum duration, and calls `runRefresh("cron")`.
4. **Database:** relevant tables are `opportunities`, `sources`, `refresh_runs`, `refresh_errors`, `keywords`, `notification_settings`, `search_profiles`, `resume_reviews`, and `admin_users`.
5. **Deduplication:** canonical URL is checked first, followed by a SHA-256 key derived from normalized company, title, and location. Missing opportunities become inactive after three successful source checks.
6. **Eligibility and scoring:** explicit hard incompatibilities are evaluated before keyword fit. The scorer produces explainable `ScoreReason` entries, while classification produces `APPLY NOW`, `APPLY SOON`, watchlist, verification, incompatibility, and rejection decisions.
7. **Notifications:** the existing Resend and Discord integrations notify on newly inserted high matches, approaching deadlines for tracked applications, and repeated source failures.
8. **Direct extension points:** the existing source table, adapters, `fetchWithPolicy`, text normalization, URL selection, refresh lock, isolated source error handling, search profile, notification delivery, and admin source controls remain in place.

## Architecture

### Curated registry

Add `lib/sources/registry.ts` as the declarative registry for official sources. Each definition adapts to the current `sources` table and includes operational fields plus code-only discovery metadata:

```ts
type CuratedSourceDefinition = {
  name: string;
  company: string;
  sourceType: SourceType;
  sourceUrl: string;
  boardToken?: string;
  priority: number;
  category: "government" | "research" | "biomedical" | "industry" | "early-career" | "funding";
  locationScope: string[];
  keywordGroups: Array<"software" | "ai-data" | "biomedical" | "programs">;
  detailPageLimit?: number;
};
```

`syncCuratedSources(db)` upserts source identity, URL, adapter type, token, and priority by unique source name. It never overwrites `enabled`, `failureCount`, `lastCheckedAt`, or `lastSuccessfulAt`, preserving administrator controls and operational history. The cron runs the sync before reading enabled sources, so deployments add new definitions without a separate application.

The first registry targets roughly thirty official endpoints across:

- NSF REU and undergraduate research information;
- NIH, NCI, DOE SULI, ORISE, NASA internships and Pathways, JPL student programs, and USAJobs student pathways;
- CUNY and Hunter research programs;
- Memorial Sloan Kettering, Cold Spring Harbor Laboratory, Rockefeller, Weill Cornell, Columbia, NYU Langone, Mount Sinai, and Albert Einstein programs;
- Dana-Farber, Broad Institute, MD Anderson, Fred Hutch, St. Jude, Mayo Clinic, and Johns Hopkins student research programs;
- structured ATS boards for computational healthcare and biotechnology employers such as Tempus AI, Recursion, insitro, Benchling, Schrödinger, and Formation Bio;
- MLH Fellowship, ACM student research competition, NASA Space Apps, and other official funded technical programs where pages expose verifiable opportunities.

Only reachable official endpoints with a parseable list or structured feed are enabled. Static informational pages that do not expose a current or recurring program may remain in the registry disabled until their parser fixture is added.

### Adapter behavior

Existing Greenhouse, Lever, and Ashby adapters remain unchanged except for source registry coverage. `custom-json` continues handling structured official feeds.

The existing custom HTML adapter gains a registry-aware discovery path:

1. Read the official index page with `fetchWithPolicy`.
2. Extract candidate anchors from articles, cards, list items, headings, and meaningful standalone links.
3. Filter candidate labels and surrounding text using the registry’s keyword groups before fetching details.
4. Fetch at most `detailPageLimit` same-origin official detail pages, defaulting to 20.
5. Extract title, description, location, deadline, compensation/funding signals, eligibility text, and the best official application URL using existing normalization and application-link ranking.
6. Fall back to the official detail page when no separate application endpoint can be verified.

Institution-specific parsing is allowed only when a fixture proves the generic path cannot extract a valid result. Paid search-provider integration is represented only by a disabled interface; the cron does not call it.

### Keyword groups

Move discovery terms into exported groups in `lib/normalization/keywords.ts`:

- `software`: software/backend/full-stack/frontend/mobile/iOS/platform/cloud/data/scientific software/research software roles;
- `ai-data`: ML, applied AI, data science, computer vision, NLP, MLOps, responsible AI, geospatial, civic technology;
- `biomedical`: bioinformatics, computational biology/genomics/oncology, biomedical and clinical informatics, medical AI and imaging, precision medicine, clinical NLP, scientific computing, drug-discovery ML, cheminformatics, computational chemistry;
- `programs`: freshman/sophomore programs, REUs, research assistantships, fellowships, scholarships, travel grants, hackathons, conferences, poster competitions, and accelerators.

These groups feed the existing `matchesKeywords` function and are discovery aids, not rigid title requirements. Biomedical matches require a computing, data, modeling, visualization, or scientific-software signal before receiving a biomedical score boost.

### Additive multi-source provenance

Add an `opportunity_sources` table without modifying or deleting existing opportunity fields:

```text
id uuid primary key
opportunity_id uuid not null -> opportunities.id on delete cascade
source_id uuid nullable -> sources.id on delete set null
source_name text not null
source_url text not null
discovered_url text not null
is_official boolean not null default true
first_seen_at timestamptz not null default now()
last_seen_at timestamptz not null default now()
content_hash text not null
unique(opportunity_id, discovered_url)
```

The migration is additive and safe for existing rows. It backfills one provenance record per existing opportunity using its current source fields. Rollback consists of dropping only `opportunity_sources`; the original `opportunities.sourceName`, `sourceUrl`, application status, and notes remain sufficient for the pre-migration application.

### Deduplication and official-source preference

Preserve canonical URL lookup and legacy dedupe compatibility. Add a versioned dedupe key based on normalized company, title, location, and program term/year. During transition, lookup order is:

1. canonical or application URL;
2. new versioned dedupe key;
3. existing legacy company/title/location key.

When a match is found, provenance is upserted instead of creating another opportunity. A higher-priority official source may replace the stored source and canonical application URL, but application status, private notes, discovery date, and user tracking fields are never overwritten. The previous discovery remains in `opportunity_sources`.

### Freshness and material updates

The refresh continues fetching each enabled source conservatively with concurrency four. For each normalized item:

- a new URL or dedupe identity inserts an opportunity and provenance row;
- a changed content hash, reopened state, deadline, eligibility, location, or application URL is a material update;
- an unchanged item updates `lastVerified`, freshness counters, source health, and provenance `lastSeenAt` without incrementing `updatedCount` or generating a candidate alert;
- explicitly closed or expired opportunities are inactive immediately;
- missing opportunities follow the existing three-successful-check stale policy;
- reopened opportunities become active and qualify as material updates.

`refresh_runs.summary` records counts for new, materially updated, reopened, unchanged, inactive, notification candidates, and source errors.

### Eligibility and 0–100 scoring

Keep the current eligibility evaluation and final classification as the gate. Explicit graduate-only, licensed-clinician, pre-December-2027 graduation, infeasible schedule, expired, and unsupported advanced wet-lab requirements receive score 0 and a rejection/incompatibility classification.

Unknown GPA, citizenship, sponsorship, transcript, and location requirements remain manual verification items rather than automatic rejection.

The score remains explainable through `scoreReasons` and is bounded from 0 to 100:

- eligibility confidence and early-college access: 25;
- technical skill alignment: 20;
- amount of software, AI, data, modeling, or computational research: 20;
- resume value, institution credibility, and technical ownership: 15;
- mentorship, publication, poster, or research-output potential: 10;
- pay, stipend, housing, relocation, or travel support: 5;
- NYC, New York metro, or U.S.-remote logistical fit: 5.

An explicit 2028 graduation requirement does not change the profile. It sets manual review with the exact reason: “Kevin’s official graduation date is May 2029, although accelerated graduation may be possible.” Generic wet-lab cancer roles do not receive computational biomedical points.

The existing `match_score` and `score_reasons` columns are reused. The default notification threshold changes from the legacy scale to 85; an idempotent migration updates only the untouched legacy default value of 7.

### Notifications

Reuse Resend and Discord. Candidates are limited to new, reopened, or materially changed opportunities and then selected by these rules:

- score at least 85;
- verified deadline within 14 days and score at least 75;
- verified rolling or early-close application and score at least 75;
- freshman/sophomore-specific program and score at least 75;
- computational cancer/biomedical, software, or AI opportunity of exceptional relevance and score at least 75.

At most ten opportunity alerts appear in a nightly digest, ordered by score, deadline urgency, and freshness. Weak results never fill unused slots. Existing tracked-application deadline alerts and repeated-source-failure alerts remain.

### Timezone-aware scheduling

Vercel cron schedules use UTC, while 4:00 AM America/New_York alternates between 08:00 UTC during daylight time and 09:00 UTC during standard time. Configure two once-daily Vercel invocations, one at 08:00 UTC and one at 09:00 UTC, through the existing route and a thin fallback route that share one authenticated handler.

The shared handler formats the invocation time with `Intl.DateTimeFormat` in `America/New_York`. Only an invocation whose local hour is 04 starts `runRefresh("cron")`; the other returns HTTP 200 with `{ ok: true, skipped: true, reason: "Outside 4 AM America/New_York window" }`. The existing global refresh lock remains a second line of defense. Manual admin refreshes do not use the time gate.

Both routes export `dynamic = "force-dynamic"` and `maxDuration = 300`. Authentication is checked before the timezone decision.

### Error handling and safety

- `fetchWithPolicy` remains the only network boundary, retaining user agent, SSRF protection, no-store caching, redirect rejection, timeout, retry, and host throttling.
- One source failure remains isolated and is recorded in `refresh_errors`.
- Registry synchronization failures fail the run before scraping because they indicate a database/configuration problem; individual source failures do not.
- Official source URLs and official application URLs are required. Unknown facts remain null.
- Existing application tracking, private notes, statuses, search profile, resume history, source enablement, and integrations are preserved.
- The new provenance table contains no user-private data.

## Testing and Verification

Use strict test-first development for every behavior:

- registry validation and idempotent upsert semantics;
- generic official HTML card and detail-page parsing;
- grouped keyword discovery and biomedical-computing guard;
- 0–100 score boundaries and 2028 manual review;
- new and legacy dedupe compatibility;
- provenance backfill and upsert behavior;
- unchanged versus material update classification;
- notification selection, ordering, and ten-item limit;
- 4:00 AM New York schedule behavior in EST and EDT;
- source failure isolation and cron authentication.

Complete verification requires the full unit suite, TypeScript, ESLint, production Next.js build, migration against the configured Neon database, a manual production refresh, and inspection of refresh/source/provenance counts without exposing secrets.

## Rollout

1. Ship schema and backfill, then verify row parity between opportunities and provenance.
2. Ship registry synchronization and parsers with new sources disabled unless their live fixture passes.
3. Enable validated official sources in bounded groups, monitoring duration and failures.
4. Ship score/freshness/notification changes and rescore opportunities during refresh.
5. Deploy the DST-safe cron routes and verify only the 4:00 AM New York candidate executes.
6. Keep the optional paid-provider interface disabled.
