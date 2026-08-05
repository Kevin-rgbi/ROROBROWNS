CREATE TABLE IF NOT EXISTS discovery_queries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stable_key text NOT NULL UNIQUE,
  search_profile_id uuid REFERENCES search_profiles(id) ON DELETE CASCADE,
  query text NOT NULL,
  allowed_domains jsonb NOT NULL DEFAULT '[]'::jsonb,
  enabled boolean NOT NULL DEFAULT false,
  refresh_interval_hours integer NOT NULL DEFAULT 168,
  priority integer NOT NULL DEFAULT 0,
  last_run_at timestamptz,
  last_successful_at timestamptz,
  result_count integer NOT NULL DEFAULT 0,
  useful_result_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS missed_opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid REFERENCES opportunities(id) ON DELETE SET NULL,
  submitted_url text NOT NULL,
  discovered_via text NOT NULL,
  notes text,
  already_known boolean NOT NULL DEFAULT false,
  reason_missed text,
  source_gap text,
  suggested_fix text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolution_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS discovery_review_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid REFERENCES opportunities(id) ON DELETE CASCADE,
  source_id uuid REFERENCES sources(id) ON DELETE SET NULL,
  missed_opportunity_id uuid REFERENCES missed_opportunities(id) ON DELETE SET NULL,
  review_type text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  title text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  confidence numeric(4, 3),
  resolution_notes text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS refresh_source_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  refresh_run_id uuid NOT NULL REFERENCES refresh_runs(id) ON DELETE CASCADE,
  source_id uuid REFERENCES sources(id) ON DELETE SET NULL,
  source_name text NOT NULL,
  source_kind text NOT NULL,
  status text NOT NULL,
  duration_ms integer NOT NULL DEFAULT 0,
  discovered_count integer NOT NULL DEFAULT 0,
  inserted_count integer NOT NULL DEFAULT 0,
  updated_count integer NOT NULL DEFAULT 0,
  skipped_count integer NOT NULL DEFAULT 0,
  parser_confidence numeric(4, 3),
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notification_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  reason text NOT NULL,
  channel text NOT NULL,
  fingerprint text NOT NULL,
  content_hash text NOT NULL,
  delivered_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT notification_events_delivery_unique UNIQUE (opportunity_id, fingerprint, channel)
);

CREATE TABLE IF NOT EXISTS opportunity_score_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  score integer NOT NULL,
  breakdown jsonb,
  reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS discovery_queries_due_idx ON discovery_queries (enabled, last_successful_at, priority);
CREATE INDEX IF NOT EXISTS missed_opportunities_submitted_idx ON missed_opportunities (submitted_at);
CREATE INDEX IF NOT EXISTS missed_opportunities_resolution_idx ON missed_opportunities (resolved_at);
CREATE INDEX IF NOT EXISTS discovery_review_status_idx ON discovery_review_items (status, review_type, created_at);
CREATE INDEX IF NOT EXISTS discovery_review_opportunity_idx ON discovery_review_items (opportunity_id);
CREATE INDEX IF NOT EXISTS refresh_source_results_run_idx ON refresh_source_results (refresh_run_id);
CREATE INDEX IF NOT EXISTS refresh_source_results_kind_idx ON refresh_source_results (source_kind, created_at);
CREATE INDEX IF NOT EXISTS notification_events_delivered_idx ON notification_events (delivered_at);
CREATE INDEX IF NOT EXISTS opportunity_score_events_opportunity_idx ON opportunity_score_events (opportunity_id, created_at);

INSERT INTO discovery_queries (stable_key, query, allowed_domains, enabled, priority)
VALUES
  ('ai-healthcare-fellowships', '"applications open" fellowship AI healthcare student', '[]'::jsonb, false, 100),
  ('innovation-expression-interest', '"expression of interest" innovation fellowship', '[]'::jsonb, false, 99),
  ('undergraduate-healthcare-innovation', '"undergraduate" healthcare innovation program apply', '[]'::jsonb, false, 98),
  ('cs-undergraduate-research', '"computer science" undergraduate research fellowship applications', '[]'::jsonb, false, 97),
  ('biomedical-innovation-fellowship', '"biomedical innovation" fellowship application', '[]'::jsonb, false, 96),
  ('clinical-innovation-program', '"clinical innovation" program applications', '[]'::jsonb, false, 95),
  ('cancer-undergraduate-research', '"cancer research" undergraduate program apply', '[]'::jsonb, false, 94),
  ('student-founder-accelerator', '"startup accelerator" student founders apply', '[]'::jsonb, false, 93),
  ('undergraduate-founder-fellowship', '"founder fellowship" undergraduate', '[]'::jsonb, false, 92),
  ('healthcare-ai-accelerator', '"AI accelerator" healthcare applications', '[]'::jsonb, false, 91),
  ('nasa-student-programs', 'site:nasa.gov "student program" applications', '["nasa.gov"]'::jsonb, false, 90),
  ('nih-undergraduate-research', 'site:nih.gov undergraduate research application', '["nih.gov"]'::jsonb, false, 89),
  ('nsf-undergraduate-cs', 'site:nsf.gov undergraduate fellowship computer science', '["nsf.gov"]'::jsonb, false, 88),
  ('new-york-student-startups', '"New York" student startup competition applications', '[]'::jsonb, false, 87),
  ('university-innovation-programs', '"university innovation program" applications open', '[]'::jsonb, false, 86)
ON CONFLICT (stable_key) DO UPDATE SET
  query = EXCLUDED.query,
  allowed_domains = EXCLUDED.allowed_domains,
  priority = EXCLUDED.priority,
  updated_at = now();
