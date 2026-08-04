ALTER TYPE "public"."opportunity_type" ADD VALUE IF NOT EXISTS 'Scholarship';
ALTER TYPE "public"."opportunity_type" ADD VALUE IF NOT EXISTS 'Competition';
ALTER TYPE "public"."opportunity_type" ADD VALUE IF NOT EXISTS 'Conference';
ALTER TYPE "public"."opportunity_type" ADD VALUE IF NOT EXISTS 'Accelerator';
ALTER TYPE "public"."opportunity_type" ADD VALUE IF NOT EXISTS 'Hackathon';

INSERT INTO "sources" ("name", "company", "source_type", "source_url", "board_token", "enabled", "priority")
VALUES
  ('ASU L''SPACE Applications', 'ASU L''SPACE', 'custom-html', 'https://lspace-applications.asu.edu/frontpage', NULL, true, 100),
  ('ASU L''SPACE Programs', 'ASU L''SPACE', 'custom-html', 'https://www.lspace.asu.edu/our-programs', NULL, true, 99)
ON CONFLICT ("name") DO UPDATE SET
  "company" = EXCLUDED."company",
  "source_type" = EXCLUDED."source_type",
  "source_url" = EXCLUDED."source_url",
  "enabled" = true,
  "priority" = EXCLUDED."priority",
  "updated_at" = now();

UPDATE "search_profiles"
SET
  "interests" = '["software engineering", "artificial intelligence", "machine learning", "LLM applications", "agentic systems", "data engineering", "full-stack development", "aerospace", "space systems", "NASA mission design", "robotics", "civic technology", "healthcare technology", "fintech", "biotechnology", "startup product development", "technical project leadership", "customer-facing engineering", "open-source technology"]'::jsonb,
  "opportunity_types" = '["Internship", "Fellowship", "Research", "Scholarship", "Competition", "Conference", "Accelerator", "Hackathon", "Apprenticeship", "Co-op", "University Program"]'::jsonb,
  "updated_at" = now();
