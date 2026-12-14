CREATE TYPE "banner_slot" AS ENUM('large', 'small');--> statement-breakpoint
CREATE TABLE "banners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"slot" "banner_slot" NOT NULL,
	"image_url" text NOT NULL,
	"alt" varchar(255) NOT NULL,
	"href" text,
	"open_in_new_tab" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "banners_position_nonnegative_chk" CHECK ("position" >= 0),
	CONSTRAINT "banners_schedule_order_chk" CHECK ("starts_at" is null OR "ends_at" is null OR "ends_at" >= "starts_at")
);
--> statement-breakpoint
CREATE INDEX "banners_slot_position_idx" ON "banners" ("slot","position","created_at");--> statement-breakpoint
CREATE INDEX "banners_active_slot_position_idx" ON "banners" ("slot","position","starts_at","ends_at") WHERE "is_active" = true;--> statement-breakpoint
ALTER TABLE "banners" ADD CONSTRAINT "fk_banner_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL;