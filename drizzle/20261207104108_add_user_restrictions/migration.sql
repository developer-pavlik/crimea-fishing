CREATE TYPE "user_restriction_type" AS ENUM('view_content', 'post_comments', 'create_products');--> statement-breakpoint
CREATE TABLE "user_restrictions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"type" "user_restriction_type" NOT NULL,
	"reason" text,
	"expires_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	"revoked_by" uuid,
	"revoke_reason" text,
	CONSTRAINT "user_restrictions_expires_after_created_chk" CHECK ("expires_at" is null OR "expires_at" > "created_at"),
	CONSTRAINT "user_restrictions_revoked_after_created_chk" CHECK ("revoked_at" is null OR "revoked_at" >= "created_at")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "user_restrictions_one_open_per_type_uidx" ON "user_restrictions" ("user_id","type") WHERE "revoked_at" is null;--> statement-breakpoint
CREATE INDEX "user_restrictions_user_created_at_idx" ON "user_restrictions" ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "user_restrictions" ADD CONSTRAINT "fk_user_restriction_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_restrictions" ADD CONSTRAINT "fk_user_restriction_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "user_restrictions" ADD CONSTRAINT "fk_user_restriction_revoked_by" FOREIGN KEY ("revoked_by") REFERENCES "users"("id") ON DELETE SET NULL;