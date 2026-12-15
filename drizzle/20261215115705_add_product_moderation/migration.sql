CREATE TYPE "product_moderation_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TABLE "app_settings" (
	"id" integer PRIMARY KEY DEFAULT 1,
	"product_moderation_enabled" boolean DEFAULT false NOT NULL,
	"remoderate_on_edit" boolean DEFAULT false NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_settings_singleton_chk" CHECK ("id" = 1)
);
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "moderation_status" "product_moderation_status" DEFAULT 'approved'::"product_moderation_status" NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "moderated_by" uuid;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "moderated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "moderation_reason" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "published_at" timestamp with time zone;--> statement-breakpoint
UPDATE "products" SET "published_at" = COALESCE("created_at", now()) WHERE "moderation_status" = 'approved' AND "published_at" IS NULL;--> statement-breakpoint
CREATE INDEX "products_approved_published_at_id_idx" ON "products" (coalesce("published_at", '1970-01-01 00:00:00+00'::timestamptz) DESC,"id" DESC NULLS LAST) WHERE "moderation_status" = 'approved';--> statement-breakpoint
CREATE INDEX "products_pending_moderation_idx" ON "products" ("created_at","id") WHERE "moderation_status" = 'pending';--> statement-breakpoint
CREATE INDEX "products_seller_moderation_status_idx" ON "products" ("seller","moderation_status","created_at" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "app_settings" ADD CONSTRAINT "fk_app_settings_updated_by" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "fk_product_moderated_by" FOREIGN KEY ("moderated_by") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
INSERT INTO "app_settings" ("id", "product_moderation_enabled", "remoderate_on_edit") VALUES (1, false, false) ON CONFLICT ("id") DO NOTHING;