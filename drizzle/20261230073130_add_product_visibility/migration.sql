ALTER TABLE "products" ADD COLUMN "is_hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "hidden_at" timestamp with time zone;--> statement-breakpoint
DROP INDEX "products_approved_published_at_id_idx";--> statement-breakpoint
CREATE INDEX "products_approved_published_at_id_idx" ON "products" (coalesce("published_at", '1970-01-01 00:00:00+00'::timestamptz) DESC,"id" DESC NULLS LAST) WHERE "moderation_status" = 'approved' AND "is_hidden" = false;