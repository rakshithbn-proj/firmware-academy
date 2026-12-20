CREATE TYPE "public"."drill_mode" AS ENUM('timed', 'untimed', 'study');--> statement-breakpoint
CREATE TYPE "public"."drill_status" AS ENUM('answering', 'follow_ups', 'review');--> statement-breakpoint
CREATE TABLE "drill_attempt" (
	"id" serial PRIMARY KEY NOT NULL,
	"drill_slug" text NOT NULL,
	"mode" "drill_mode" NOT NULL,
	"status" "drill_status" DEFAULT 'answering' NOT NULL,
	"simulation_id" integer,
	"follow_up_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"answer" text DEFAULT '' NOT NULL,
	"follow_up_answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"confidence" integer,
	"self_scores" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"follow_up_scores" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"score" real,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answered_at" timestamp with time zone,
	"submitted_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "interview_simulation" (
	"id" serial PRIMARY KEY NOT NULL,
	"role" text NOT NULL,
	"drill_slugs" jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "quiz_attempt" ADD COLUMN "confidence" jsonb;--> statement-breakpoint
ALTER TABLE "drill_attempt" ADD CONSTRAINT "drill_attempt_simulation_id_interview_simulation_id_fk" FOREIGN KEY ("simulation_id") REFERENCES "public"."interview_simulation"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "drill_attempt_slug_idx" ON "drill_attempt" USING btree ("drill_slug");--> statement-breakpoint
CREATE INDEX "drill_attempt_started_idx" ON "drill_attempt" USING btree ("started_at");--> statement-breakpoint
CREATE INDEX "drill_attempt_sim_idx" ON "drill_attempt" USING btree ("simulation_id");