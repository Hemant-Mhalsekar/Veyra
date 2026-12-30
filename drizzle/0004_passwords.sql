-- Sign-ins from before passwords end here. Those accounts set a password through "Forgot password".
DELETE FROM "sessions";--> statement-breakpoint
DELETE FROM "login_codes";--> statement-breakpoint
CREATE TYPE "public"."code_purpose" AS ENUM('signup', 'reset', 'nothing');--> statement-breakpoint
CREATE TABLE "sign_in_tries" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"from" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "password_hash" text;--> statement-breakpoint
ALTER TABLE "login_codes" ADD COLUMN "purpose" "code_purpose" NOT NULL;--> statement-breakpoint
ALTER TABLE "login_codes" ADD COLUMN "name" text;--> statement-breakpoint
ALTER TABLE "login_codes" ADD COLUMN "password_hash" text;--> statement-breakpoint
CREATE INDEX "sign_in_tries_email_created_at_index" ON "sign_in_tries" USING btree ("email","created_at");--> statement-breakpoint
CREATE INDEX "sign_in_tries_from_created_at_index" ON "sign_in_tries" USING btree ("from","created_at");