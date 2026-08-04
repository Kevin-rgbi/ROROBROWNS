ALTER TABLE "notification_settings" ALTER COLUMN "high_match_threshold" SET DEFAULT 85;
--> statement-breakpoint
UPDATE "notification_settings"
SET "high_match_threshold" = 85,
    "updated_at" = now()
WHERE "high_match_threshold" = 7;
