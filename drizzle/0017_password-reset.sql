CREATE TABLE "owner_credential" (
	"id" integer PRIMARY KEY NOT NULL,
	"password_hash" text,
	"recovery_hash" text,
	"env_hash" text NOT NULL
);
