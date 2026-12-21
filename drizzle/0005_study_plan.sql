CREATE TABLE "study_plan" (
	"id" serial PRIMARY KEY NOT NULL,
	"role" text NOT NULL,
	"started_on" date NOT NULL,
	"depth_order" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
