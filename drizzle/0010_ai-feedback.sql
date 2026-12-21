ALTER TABLE "drill_attempt" ADD COLUMN "ai_feedback" jsonb;--> statement-breakpoint
ALTER TABLE "exercise_submission" ADD COLUMN "ai_review" jsonb;