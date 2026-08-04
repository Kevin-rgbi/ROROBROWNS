CREATE TABLE "opportunity_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"opportunity_id" uuid NOT NULL,
	"source_id" uuid,
	"source_name" text NOT NULL,
	"source_url" text NOT NULL,
	"discovered_url" text NOT NULL,
	"is_official" boolean DEFAULT true NOT NULL,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"content_hash" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "opportunity_sources" ADD CONSTRAINT "opportunity_sources_opportunity_id_opportunities_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunities"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "opportunity_sources" ADD CONSTRAINT "opportunity_sources_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "opportunity_sources_opportunity_url_unique" ON "opportunity_sources" USING btree ("opportunity_id","discovered_url");
--> statement-breakpoint
CREATE INDEX "opportunity_sources_source_idx" ON "opportunity_sources" USING btree ("source_id");
--> statement-breakpoint
CREATE INDEX "opportunity_sources_seen_idx" ON "opportunity_sources" USING btree ("last_seen_at");
--> statement-breakpoint
INSERT INTO "opportunity_sources" (
	"opportunity_id",
	"source_id",
	"source_name",
	"source_url",
	"discovered_url",
	"is_official",
	"first_seen_at",
	"last_seen_at",
	"content_hash"
)
SELECT
	opportunity."id",
	source."id",
	opportunity."source_name",
	opportunity."source_url",
	opportunity."canonical_url",
	true,
	opportunity."date_discovered",
	opportunity."last_verified",
	opportunity."content_hash"
FROM "opportunities" AS opportunity
LEFT JOIN "sources" AS source ON source."name" = opportunity."source_name"
ON CONFLICT ("opportunity_id", "discovered_url") DO NOTHING;

-- Reversible rollback: DROP TABLE IF EXISTS "opportunity_sources";
