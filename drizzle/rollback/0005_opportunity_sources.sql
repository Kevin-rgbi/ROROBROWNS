-- Safe rollback for drizzle/0005_opportunity_sources.sql.
-- No application statuses, tracking fields, private notes, sources, or opportunities are changed.
DROP TABLE IF EXISTS "opportunity_sources";
