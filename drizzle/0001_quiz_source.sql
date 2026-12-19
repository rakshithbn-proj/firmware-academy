CREATE TYPE "public"."quiz_source" AS ENUM('seed', 'ai');--> statement-breakpoint
ALTER TABLE "quiz" ADD COLUMN "source" "quiz_source" DEFAULT 'ai' NOT NULL;--> statement-breakpoint
ALTER TABLE "quiz" ADD COLUMN "seed_hash" text;