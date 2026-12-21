CREATE TABLE "repo_file" (
	"id" serial PRIMARY KEY NOT NULL,
	"repo_id" integer NOT NULL,
	"path" text NOT NULL,
	"size" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_repo" (
	"id" serial PRIMARY KEY NOT NULL,
	"owner" text NOT NULL,
	"repo" text NOT NULL,
	"sha" text NOT NULL,
	"ref" text NOT NULL,
	"description" text,
	"readme_path" text,
	"readme_excerpt" text,
	"file_count" integer DEFAULT 0 NOT NULL,
	"truncated" boolean DEFAULT false NOT NULL,
	"indexed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "repo_file" ADD CONSTRAINT "repo_file_repo_id_saved_repo_id_fk" FOREIGN KEY ("repo_id") REFERENCES "public"."saved_repo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "repo_file_uq" ON "repo_file" USING btree ("repo_id","path");--> statement-breakpoint
CREATE UNIQUE INDEX "saved_repo_uq" ON "saved_repo" USING btree ("owner","repo");