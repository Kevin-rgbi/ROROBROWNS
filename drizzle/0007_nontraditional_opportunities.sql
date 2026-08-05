ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS category text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS subtype text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS application_open_date timestamptz;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS application_deadline timestamptz;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS priority_deadline timestamptz;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS rolling_admissions boolean;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS program_start_date timestamptz;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS program_end_date timestamptz;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS interview_date timestamptz;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS info_session_date timestamptz;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS commitment_hours_per_week numeric(5, 2);
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS program_duration_text text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS compensation_type text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS stipend_amount text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS prize_amount text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS funding_amount text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS application_fee text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS contact_information text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS requires_resume boolean;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS requires_cv boolean;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS requires_essay boolean;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS requires_recommendation boolean;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS requires_portfolio boolean;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS requires_video boolean;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS requires_transcript boolean;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS cohort_name text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS cohort_year integer;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS program_application_state text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS official_application_url text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS official_program_url text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS discovery_url text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS initial_discovery_channel text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS discovery_query text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS discovery_source_id uuid;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS eligibility_summary text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS education_levels jsonb;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS eligible_graduation_years jsonb;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS citizenship_requirement text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS visa_sponsorship text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS age_requirement text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS career_stage jsonb;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS discipline_tags jsonb;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS sector_tags jsonb;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS location_type text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS geographic_restrictions jsonb;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS parsed_dates jsonb;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS eligibility_result jsonb;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS parser_confidence numeric(4, 3);
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS score_breakdown jsonb;

ALTER TABLE sources ADD COLUMN IF NOT EXISTS source_kind text;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS organization text;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS parser text;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS category_hints jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS keyword_hints jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS allowed_domains jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS include_patterns jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS exclude_patterns jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS crawl_depth integer NOT NULL DEFAULT 1;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS detail_page_limit integer NOT NULL DEFAULT 20;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS refresh_interval_hours integer NOT NULL DEFAULT 24;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE opportunity_sources ADD COLUMN IF NOT EXISTS discovery_channel text;
ALTER TABLE opportunity_sources ADD COLUMN IF NOT EXISTS referring_url text;
ALTER TABLE opportunity_sources ADD COLUMN IF NOT EXISTS discovery_query text;
ALTER TABLE opportunity_sources ADD COLUMN IF NOT EXISTS url_role text;
ALTER TABLE opportunity_sources ADD COLUMN IF NOT EXISTS parser_confidence numeric(4, 3);

UPDATE opportunities
SET category = CASE opportunity_type::text
  WHEN 'Internship' THEN 'employment'
  WHEN 'Externship' THEN 'employment'
  WHEN 'Apprenticeship' THEN 'employment'
  WHEN 'Co-op' THEN 'employment'
  WHEN 'Early Career' THEN 'employment'
  WHEN 'Research' THEN 'research'
  WHEN 'Fellowship' THEN 'education'
  WHEN 'Scholarship' THEN 'funding'
  WHEN 'Competition' THEN 'competition'
  WHEN 'Hackathon' THEN 'competition'
  WHEN 'Conference' THEN 'conference'
  WHEN 'Accelerator' THEN 'entrepreneurship'
  WHEN 'University Program' THEN 'education'
  ELSE 'other'
END
WHERE category IS NULL;

UPDATE opportunities
SET subtype = CASE opportunity_type::text
  WHEN 'Internship' THEN 'internship'
  WHEN 'Research' THEN 'research_program'
  WHEN 'Fellowship' THEN 'fellowship'
  WHEN 'Scholarship' THEN 'scholarship'
  WHEN 'Competition' THEN 'pitch_competition'
  WHEN 'Hackathon' THEN 'hackathon'
  WHEN 'Conference' THEN 'conference'
  WHEN 'Accelerator' THEN 'accelerator'
  WHEN 'University Program' THEN 'educational_program'
  WHEN 'Early Career' THEN 'job'
  ELSE 'other'
END
WHERE subtype IS NULL;

UPDATE opportunities
SET
  application_deadline = COALESCE(application_deadline, deadline),
  official_application_url = COALESCE(official_application_url, apply_url),
  official_program_url = COALESCE(official_program_url, canonical_url),
  discovery_url = COALESCE(discovery_url, source_url),
  initial_discovery_channel = COALESCE(
    initial_discovery_channel,
    CASE WHEN source_type::text IN ('greenhouse', 'lever', 'ashby') THEN 'ats' ELSE 'official_listing' END
  );

UPDATE sources
SET
  source_kind = COALESCE(source_kind, replace(source_type::text, '-', '_')),
  organization = COALESCE(organization, company);

UPDATE opportunity_sources
SET
  discovery_channel = COALESCE(discovery_channel, 'official_listing'),
  referring_url = COALESCE(referring_url, source_url),
  url_role = COALESCE(url_role, 'overview');

CREATE INDEX IF NOT EXISTS opportunities_category_subtype_idx ON opportunities (category, subtype);
CREATE INDEX IF NOT EXISTS opportunities_application_deadline_idx ON opportunities (application_deadline);
CREATE INDEX IF NOT EXISTS sources_kind_due_idx ON sources (source_kind, enabled, last_successful_at);
CREATE INDEX IF NOT EXISTS opportunity_sources_channel_idx ON opportunity_sources (discovery_channel, last_seen_at);
