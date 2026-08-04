CREATE TABLE "search_profiles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text DEFAULT 'Primary profile' NOT NULL,
  "profile_summary" text DEFAULT '' NOT NULL,
  "current_undergraduate" boolean DEFAULT true NOT NULL,
  "gpa" numeric(3,2),
  "home_location" text DEFAULT 'New York City' NOT NULL,
  "location_preferences" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "target_terms" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "target_roles" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "interests" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "experience_highlights" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "opportunity_types" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "last_resume_review_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resume_reviews" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "search_profile_id" uuid REFERENCES "search_profiles"("id") ON DELETE set null,
  "model" text NOT NULL,
  "resume_fingerprint" text NOT NULL,
  "review" jsonb NOT NULL,
  "applied_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "resume_reviews_created_idx" ON "resume_reviews" USING btree ("created_at");
