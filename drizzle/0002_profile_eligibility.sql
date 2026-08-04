ALTER TABLE "search_profiles" ADD COLUMN "current_class_year" text DEFAULT 'Freshman' NOT NULL;
--> statement-breakpoint
ALTER TABLE "search_profiles" ADD COLUMN "expected_graduation_year" integer DEFAULT 2029 NOT NULL;
--> statement-breakpoint
ALTER TABLE "search_profiles" ADD COLUMN "us_work_authorized" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE "search_profiles" ADD COLUMN "us_citizen" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "search_profiles" ADD COLUMN "veteran" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "search_profiles" ADD COLUMN "security_clearance" boolean DEFAULT false NOT NULL;
