CREATE TYPE "public"."application_status" AS ENUM('Not Reviewed','Interested','Applying','Applied','Assessment','Interview','Offer','Rejected','Withdrawn','Archived');
--> statement-breakpoint
CREATE TYPE "public"."remote_status" AS ENUM('On-site','Hybrid','Remote','Unspecified');
--> statement-breakpoint
CREATE TYPE "public"."opportunity_type" AS ENUM('Internship','Externship','Fellowship','Research','Apprenticeship','Co-op','Early Career','University Program','Other');
--> statement-breakpoint
CREATE TYPE "public"."source_type" AS ENUM('greenhouse','lever','ashby','custom-json','custom-html');
--> statement-breakpoint
CREATE TYPE "public"."keyword_category" AS ENUM('opportunity','subject','exclude');
--> statement-breakpoint
CREATE TYPE "public"."refresh_status" AS ENUM('running','completed','completed_with_errors','failed');
--> statement-breakpoint
CREATE TABLE "opportunities" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "external_id" text, "company" text NOT NULL, "position" text NOT NULL,
  "description" text NOT NULL, "short_description" text, "location" text,
  "remote_status" "remote_status" DEFAULT 'Unspecified' NOT NULL,
  "employment_type" text, "opportunity_type" "opportunity_type" DEFAULT 'Other' NOT NULL,
  "semester" text, "program_year" integer, "required_graduation_year" text,
  "required_major" text, "minimum_gpa" numeric(3,2), "eligibility" text,
  "freshman_eligible" boolean DEFAULT false NOT NULL, "sophomore_eligible" boolean DEFAULT false NOT NULL,
  "paid" boolean, "deadline" timestamp with time zone, "date_posted" timestamp with time zone,
  "date_discovered" timestamp with time zone DEFAULT now() NOT NULL,
  "last_verified" timestamp with time zone DEFAULT now() NOT NULL,
  "source_name" text NOT NULL, "source_type" "source_type" NOT NULL, "source_url" text NOT NULL,
  "apply_url" text NOT NULL, "canonical_url" text NOT NULL, "dedupe_key" text NOT NULL,
  "match_score" integer DEFAULT 0 NOT NULL, "score_reasons" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "application_status" "application_status" DEFAULT 'Not Reviewed' NOT NULL, "private_notes" text,
  "is_active" boolean DEFAULT true NOT NULL, "is_development_seed" boolean DEFAULT false NOT NULL,
  "content_hash" text NOT NULL, "missing_check_count" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "opportunities_canonical_url_unique" ON "opportunities" USING btree ("canonical_url");
--> statement-breakpoint
CREATE INDEX "opportunities_dedupe_key_idx" ON "opportunities" USING btree ("dedupe_key");
--> statement-breakpoint
CREATE INDEX "opportunities_active_score_idx" ON "opportunities" USING btree ("is_active","match_score");
--> statement-breakpoint
CREATE INDEX "opportunities_deadline_idx" ON "opportunities" USING btree ("deadline");
--> statement-breakpoint
CREATE TABLE "sources" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL, "name" text NOT NULL, "company" text NOT NULL,
  "source_type" "source_type" NOT NULL, "source_url" text NOT NULL, "board_token" text,
  "enabled" boolean DEFAULT true NOT NULL, "priority" integer DEFAULT 0 NOT NULL,
  "last_checked_at" timestamp with time zone, "last_successful_at" timestamp with time zone,
  "failure_count" integer DEFAULT 0 NOT NULL, "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "sources_name_unique" ON "sources" USING btree ("name");
--> statement-breakpoint
CREATE INDEX "sources_enabled_priority_idx" ON "sources" USING btree ("enabled","priority");
--> statement-breakpoint
CREATE TABLE "refresh_runs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL, "status" "refresh_status" DEFAULT 'running' NOT NULL,
  "trigger" text DEFAULT 'cron' NOT NULL, "lock_key" text,
  "started_at" timestamp with time zone DEFAULT now() NOT NULL, "completed_at" timestamp with time zone,
  "duration_ms" integer, "sources_checked" integer DEFAULT 0 NOT NULL, "opportunities_found" integer DEFAULT 0 NOT NULL,
  "inserted_count" integer DEFAULT 0 NOT NULL, "updated_count" integer DEFAULT 0 NOT NULL,
  "inactive_count" integer DEFAULT 0 NOT NULL, "error_count" integer DEFAULT 0 NOT NULL,
  "summary" jsonb DEFAULT '{}'::jsonb NOT NULL, "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "refresh_runs_lock_key_unique" ON "refresh_runs" USING btree ("lock_key");
--> statement-breakpoint
CREATE INDEX "refresh_runs_started_idx" ON "refresh_runs" USING btree ("started_at");
--> statement-breakpoint
CREATE TABLE "refresh_errors" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "refresh_run_id" uuid REFERENCES "refresh_runs"("id") ON DELETE cascade,
  "source_id" uuid REFERENCES "sources"("id") ON DELETE set null, "source_name" text,
  "code" text DEFAULT 'SOURCE_ERROR' NOT NULL, "message" text NOT NULL,
  "details" jsonb DEFAULT '{}'::jsonb NOT NULL, "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "refresh_errors_run_idx" ON "refresh_errors" USING btree ("refresh_run_id");
--> statement-breakpoint
CREATE TABLE "keywords" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL, "value" text NOT NULL,
  "category" "keyword_category" NOT NULL, "enabled" boolean DEFAULT true NOT NULL,
  "weight" integer DEFAULT 1 NOT NULL, "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "keywords_value_category_unique" ON "keywords" USING btree ("value","category");
--> statement-breakpoint
CREATE TABLE "admin_users" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL, "email" text NOT NULL, "name" text, "image" text,
  "last_login_at" timestamp with time zone, "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "admin_users_email_unique" ON "admin_users" USING btree ("email");
--> statement-breakpoint
CREATE TABLE "notification_settings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL, "email_enabled" boolean DEFAULT false NOT NULL,
  "discord_enabled" boolean DEFAULT false NOT NULL, "high_match_threshold" integer DEFAULT 7 NOT NULL,
  "deadline_days" integer DEFAULT 7 NOT NULL, "source_failure_threshold" integer DEFAULT 3 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL, "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
