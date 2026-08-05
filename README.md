# Opportunity Monitor

Opportunity Monitor is a production-oriented personal dashboard that discovers undergraduate opportunities from approved public sources, normalizes them into one dataset, scores them against a defined student profile, and supports private application tracking.

The application is built for Vercel with Next.js App Router, TypeScript strict mode, Tailwind CSS, Neon PostgreSQL, Drizzle ORM, Auth.js/NextAuth, Zod, Vercel Cron Jobs, and Vitest. It does not scrape LinkedIn, Indeed, Handshake, authenticated pages, CAPTCHA-protected sites, or sources that prohibit automated access.

## What is included

- Public dashboard, searchable opportunity feed, and detailed score explanations
- Private application status, notes, CSV export, and administrator tools
- Greenhouse, Lever, Ashby, custom JSON/HTML, official program/listing pages, RSS/Atom, sitemap, and calendar adapters
- Registry-first coverage of official government, research, biomedical, early-career, funding, and technical-industry sources
- URL/content/title/term deduplication with multi-source provenance and application data preserved on rediscovery
- Explainable 0–100 scoring with hard eligibility gates and explicit 2028-graduation manual review
- Three-refresh stale policy—records are never automatically deleted
- Daily Vercel Cron refresh with database locking and isolated source errors
- Timeouts, retry/backoff, concurrency limits, per-domain pacing, and a descriptive user agent
- SSRF validation, HTML sanitization, Zod validation, authorization checks, and mass-assignment allowlists
- Optional Resend email and Discord notifications
- Private Qwen resume review with structured feedback and explicit search-profile updates
- Fixture-backed unit tests that never call live source websites
- Development-only seed data, never inserted automatically

## Local setup

Requirements: Node.js 20.9 or newer (Node 24 is recommended), npm, a Neon database, and Google OAuth credentials for administrator access.

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local`, run the migration, and start the app:

```bash
npm run db:migrate
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). With no database, development mode displays clearly isolated demo records for UI work; production never falls back to demo data.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Pooled Neon PostgreSQL connection string |
| `AUTH_SECRET` | Yes | Auth.js signing secret; generate with `openssl rand -base64 32` |
| `AUTH_GOOGLE_ID` | Yes for admin | Google OAuth client ID |
| `AUTH_GOOGLE_SECRET` | Yes for admin | Google OAuth client secret |
| `ADMIN_EMAILS` | Yes for admin | Comma-separated allowlist of administrator emails |
| `ADMIN_PASSWORD_HASH` | Yes for password login | Server-only scrypt password hash in `scrypt:salt:hex` format |
| `CRON_SECRET` | Yes on Vercel | Bearer secret used by Vercel Cron |
| `AI_GATEWAY_API_KEY` | Local only | Vercel AI Gateway API key; Vercel deployments use OIDC automatically |
| `QWEN_MODEL` | Optional | Gateway model ID; defaults to `alibaba/qwen3.7-plus` |
| `QWEN_LINK_MODEL` | Optional | Open-weight Qwen model used only to disambiguate application links; defaults to `alibaba/qwen3-next-80b-a3b-instruct` |
| `QWEN_PROGRAM_MODEL` | Optional | Open-weight Qwen fallback for unresolved facts already present on an official page |
| `SEARCH_PROVIDER` | Optional | Set to `brave` to enable controlled official-domain search; defaults to `disabled` |
| `BRAVE_SEARCH_API_KEY` | With Brave search | Server-only Brave Search API credential |
| `RESEND_API_KEY` | Optional | Resend API key; kept server-only |
| `NOTIFICATION_EMAIL` | Optional | Email notification destination |
| `DISCORD_WEBHOOK_URL` | Optional | Discord notification webhook; kept server-only |
| `NEXT_PUBLIC_APP_URL` | Yes | Canonical application URL |
| `NEXTAUTH_URL` | Yes | Auth.js base URL; use the same canonical URL |

Never prefix secrets with `NEXT_PUBLIC_`, and never commit `.env.local`.

## Qwen resume review and search profile

The protected `/admin/resume` workspace sends pasted resume text to Qwen 3.7 Plus through Vercel AI Gateway and requests a validated, structured review. It returns strengths, gaps, recruiter signals, factual bullet rewrites, next steps, and a complete search-profile proposal. The proposal is preview-only until an administrator explicitly applies it.

Applying or manually editing a profile immediately re-scores stored opportunities and changes the terms used by future refreshes. Raw resume text is not stored; the database keeps only the structured review and a SHA-256 fingerprint used for traceability.

Vercel deployments authenticate to AI Gateway with OIDC. For local development, create an AI Gateway API key and set `AI_GATEWAY_API_KEY` in `.env.local`. Override `QWEN_MODEL` only with another AI Gateway model that supports structured output.

## Direct application links

The dashboard ranks the ten highest-scoring active opportunities in a **Top 10 to apply for** section. Every Apply button opens the application URL supplied by an official ATS feed or discovered on the monitored public page, including Google Forms.

Custom HTML sources first use deterministic link signals such as Google Forms hosts and Apply/Register labels. Only ambiguous rows are sent to the open-weight Qwen fallback, which may select an index from the links already present on the page but cannot invent or rewrite a URL. If AI Gateway is unavailable, refreshes continue with the deterministic result.

## Neon and Drizzle

### Create Neon through Vercel

1. Create or import the GitHub repository into Vercel.
2. In the Vercel project, open **Storage / Marketplace** and add Neon.
3. Create a database and connect it to the Production, Preview, and Development environments as appropriate.
4. Pull the injected variables locally with `vercel env pull .env.local` or paste the pooled connection string into `DATABASE_URL`.

You can also create a project directly at Neon, copy its pooled connection URL, and add `DATABASE_URL` to Vercel manually. Use separate Neon branches for preview and production when possible.

### Migrations

The initial SQL migration is committed in `drizzle/0000_initial.sql`; later migrations add the search profile, eligibility fields, space radar, multi-source provenance, and the 0–100 notification threshold.

```bash
npm run db:generate  # generate a migration after schema changes
npm run db:migrate   # apply pending migrations using .env.local
npm run db:studio    # inspect the database
```

Run production migrations deliberately before promoting a deployment. Back up or create a Neon branch before destructive schema changes.

`drizzle/0005_opportunity_sources.sql` is additive. It creates `opportunity_sources` and backfills one observation from each existing opportunity without altering statuses, private notes, application tracking, source enablement, or opportunity rows. Its safe rollback is `drizzle/rollback/0005_opportunity_sources.sql`, which drops only the provenance table. `drizzle/0006_match_score_threshold.sql` changes the default high-match threshold to 85 and updates only rows still using the untouched legacy default of 7.

`drizzle/0007_nontraditional_opportunities.sql` adds nullable structured program and provenance fields without replacing legacy columns. `drizzle/0008_discovery_operations.sql` adds query controls, missed-opportunity reports, review items, per-source results, notification history, and score history. Both migrations are additive, use stable backfills only where values are null, and have matching rollbacks that remove only their new structures.

## Auth.js administrator access

This project uses the latest stable `next-auth` release with JWT sessions, a server-hashed administrator password, and optional Google OAuth. It intentionally avoids an open sign-up flow.

For password login, set `AUTH_SECRET`, `ADMIN_EMAILS`, and `ADMIN_PASSWORD_HASH`. The hash must use the `scrypt:salt:hex` format and the password must contain at least 16 characters. Google OAuth remains optional: create a Google OAuth web application, add `/api/auth/callback/google` on the local and production domains as redirect URIs, then set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

The allowlist is checked during sign-in and again on every protected page/API request. Proxy or middleware is not treated as the authorization boundary.

## Sources

Add or disable sources at `/admin/sources`. Use `/admin/discovery` to control approved search queries, review uncertain results, inspect adapter health, and submit an official URL that the scanner missed.

The code-owned registry in `lib/sources/registry.ts` is synchronized before each refresh. It upserts source identity, URL, adapter, token, and priority, but deliberately does not overwrite administrator enable/disable choices, failure counts, or last-check timestamps. New official endpoints should be added disabled unless they are reachable and covered by a fixture. The registry contains government, NYC/CUNY research, computational biomedical and cancer-research, technical industry, early-career, scholarship, grant, competition, and conference sources. A blocked or access-controlled source must remain disabled rather than being bypassed.

### Greenhouse

- Type: `greenhouse`
- Source URL: the company’s public careers or Greenhouse board URL
- Board token: the value used by `boards.greenhouse.io/{token}`
- Adapter endpoint: official `boards-api.greenhouse.io` JSON API

### Lever

- Type: `lever`
- Source URL: the company’s public Lever board
- Board token: the value used by `jobs.lever.co/{token}`
- Adapter endpoint: official public Lever postings JSON API

### Ashby

- Type: `ashby`
- Source URL: the company’s public Ashby board
- Board token: the job-board name used by Ashby
- Adapter endpoint: public Ashby job-board JSON API

### Custom JSON

Use a public HTTP(S) endpoint that returns an array, or an object containing `jobs`, `opportunities`, `results`, `data`, or `items`. Common field names are mapped conservatively. A custom adapter is preferable when a source has a stable but unusual schema.

### Custom HTML

Only add pages that explicitly permit automated access. Curated official pages use bounded index/detail discovery, same-origin detail links, and a maximum of 20 detail requests per source. Parsing remains conservative: it does not execute scripts, bypass access controls, or solve CAPTCHAs. Private-network hosts, embedded credentials, nonstandard ports, and inaccessible detail pages are rejected or isolated.

### Official program discovery

- `program_page` parses one official application or program page.
- `listing_page` follows only bounded, approved detail links from an official index.
- `rss`, `sitemap`, `calendar`, and `newsroom` discover candidates but still pass each page through the same active-opportunity detector.
- `search_query` is optional, disabled by default, restricted to approved domains, and never turns an unknown domain directly into an opportunity.
- Robots rules, same-origin/domain allowlists, request pacing, SSRF checks, and detail limits apply before candidate pages enter normalization.

## Refresh pipeline and Cron

The daily target is **4:00 AM America/New_York**. Because Vercel cron expressions are UTC, `vercel.json` schedules `/api/cron/refresh` at `0 8 * * *` and `/api/cron/refresh-standard-time` at `0 9 * * *`. Both routes authenticate `Authorization: Bearer $CRON_SECRET` before a shared timezone gate; only the invocation whose New York local hour is 04 runs. The other returns a successful no-op. This covers EDT and EST without manually changing the schedule, and the database refresh lock remains a second line of defense.

The refresh service:

1. Acquires a unique database lock and creates a `refreshRuns` record.
2. Synchronizes the curated registry without overwriting administrator controls.
3. Loads enabled sources by priority and fetches up to four concurrently.
4. Dispatches each due source by source kind, then normalizes, sanitizes, validates, applies grouped discovery terms, eligibility-gates, scores, and deduplicates records.
5. Looks up canonical/application URL, versioned title/company/location/term identity, then the legacy key for compatibility.
6. Upserts source provenance while preserving private notes, application status, original discovery time, and tracking history.
7. Separates new, materially updated, reopened, unchanged, inactive, and notification-candidate counts.
8. Increments missing counts and inactivates a record only after three consecutive misses.
9. Records source errors without aborting the other sources, sends optional notifications, and finalizes the run summary.

Source-specific refresh intervals prevent low-change program pages from being fetched as often as fast-moving feeds. The admin discovery workspace shows per-kind discoveries and errors, pending manual review, unresolved missed-source reports, and controlled search-query yield.

Administrators can invoke the same pipeline with `POST /api/admin/refresh`. Concurrent refreshes return HTTP 409.

## Notifications

Notification delivery defaults to disabled. Configure credentials in Vercel, then enable channels at `/settings`.

- Resend requires `RESEND_API_KEY` and `NOTIFICATION_EMAIL`. Replace the development sender with a verified domain before production use.
- Discord requires `DISCORD_WEBHOOK_URL`.
- Only new, reopened, or materially changed opportunities are considered.
- An unconditional high match requires at least 85 points; a stored threshold above 85 makes this stricter.
- Scores from 75–84 require a verified deadline within at most 14 days, a rolling/early-close signal, underclass eligibility, or exceptional software/AI/computational-biomedical relevance.
- Rejected and student-incompatible items are excluded, weak results never fill unused slots, and each digest contains at most ten opportunity alerts.
- Tracked-application deadline alerts and repeated-source-failure alerts remain in the same Resend/Discord digest.

The schema also stores deadline and repeated-source-failure thresholds so those notification policies can be expanded without another migration.

## Development seed data

Seed records are explicitly marked `isDevelopmentSeed=true` and are never loaded automatically:

```bash
npm run db:seed
npm run db:seed:clear
```

The seed command refuses production when `NODE_ENV=production` unless `ALLOW_DEV_SEED=true` is deliberately set for a one-off operation.

## Quality checks

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

Tests cover normalization, grouped keyword discovery, program/listing/feed/sitemap/calendar parsing, controlled search validation, 0–100 category-aware score rules, 2028 manual review, institution eligibility, URL/program-family/cohort duplicate keys, multi-source provenance, material-change detection, notification fingerprints, deadline/GPA/graduation-year parsing, underclass eligibility, stale handling, cron authorization, EST/EDT scheduling, and saved source fixtures.

## Deploy to Vercel

1. Push the repository to GitHub and import it in Vercel.
2. Add Neon from the Vercel Marketplace and configure all required environment variables.
3. Set the Google production OAuth callback URL.
4. Run `npm run db:migrate` against the production Neon branch.
5. Deploy. Vercel detects Next.js automatically and provisions the Cron Job from `vercel.json`.
6. Confirm `/`, `/opportunities`, and `/login`, then run one manual refresh from `/admin`.
7. Inspect `/admin/refresh-runs` and Vercel Function logs for the first scheduled execution.

Cron Jobs run only on production deployments. The route is configured for a 300-second maximum duration; actual platform limits depend on the Vercel plan.

## Troubleshooting

- **Source returns 401/403/CAPTCHA:** disable it. Do not bypass protection; find an official API or permitted feed.
- **Repeated 429 errors:** reduce source frequency or add a source-specific adapter with a longer interval.
- **Source shows no matches:** inspect its current public schema, confirm the board token, then add a saved fixture before changing the adapter.
- **Refresh returns 409:** another refresh owns the database lock. Check the latest run before intervening.
- **A crashed run leaves a lock:** inspect `refresh_runs`; after confirming no function is active, set the stale run’s `lock_key` to `NULL` and mark it failed.
- **Google login is denied:** verify the exact lowercase email exists in `ADMIN_EMAILS` and the callback URI matches the current domain.
- **Build lacks `DATABASE_URL`:** this is supported; the Neon client is initialized lazily. Runtime database pages require the variable.
- **Qwen review returns an AI Gateway error:** verify the Vercel project has AI Gateway enabled or set `AI_GATEWAY_API_KEY` locally, then confirm the account has billing verification and available credits.

## Security and operations

- Database clients and third-party SDKs are initialized only on the server and only when needed.
- Admin APIs independently verify the session and email allowlist.
- Public reads remove private notes and application tracking status.
- Update APIs use strict Zod allowlists to prevent mass assignment.
- Fetched HTML is sanitized before storage and custom URLs are checked for SSRF risk.
- Postgres parameterization through Drizzle prevents SQL injection.
- Cron and notification secrets remain server-only.

Neon point-in-time restore availability depends on the plan. For a personal production system, schedule logical exports of critical tables, retain CSV exports separately, and test restoration periodically. Application status and private notes are preserved during refreshes but should still be included in backups.

## Known limitations

- Custom HTML parsing is intentionally generic; complex sites need a small source-specific adapter and fixture.
- ATS providers can change their public response schemas without notice.
- Deadline and repeated-failure alerts are evaluated during the daily refresh, so they are delivered at most once per refresh rather than in real time.
- The public dashboard does not expose private application counts, notes, or statuses.

## License

Personal project. Review source terms and robots policies before adding any monitored website.
