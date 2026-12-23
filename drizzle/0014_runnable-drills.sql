ALTER TABLE "drill_attempt" ADD COLUMN "code" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "drill_attempt" ADD COLUMN "test_result" jsonb;