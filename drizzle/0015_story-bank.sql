CREATE TYPE "public"."story_scope" AS ENUM('component', 'team', 'cross-team');--> statement-breakpoint
CREATE TABLE "story" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"scope" "story_scope" DEFAULT 'component' NOT NULL,
	"competencies" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"situation" text DEFAULT '' NOT NULL,
	"task" text DEFAULT '' NOT NULL,
	"action" text DEFAULT '' NOT NULL,
	"result" text DEFAULT '' NOT NULL,
	"learning" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "story_practice" (
	"id" serial PRIMARY KEY NOT NULL,
	"question_id" text NOT NULL,
	"story_id" integer,
	"seconds" integer NOT NULL,
	"scores" jsonb NOT NULL,
	"points" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "story_practice" ADD CONSTRAINT "story_practice_story_id_story_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."story"("id") ON DELETE set null ON UPDATE no action;