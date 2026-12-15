import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { appSettings } from "@/db/schema";

const APP_SETTINGS_SINGLETON_ID = 1;
const PRODUCT_MODERATION_BYPASS_ROLES = new Set([
  "moderator",
  "admin",
  "superadmin",
]);

export interface ModerationSettings {
  productModerationEnabled: boolean;
  remoderateOnEdit: boolean;
}

const DEFAULT_MODERATION_SETTINGS: ModerationSettings = {
  productModerationEnabled: false,
  remoderateOnEdit: false,
};

export function canBypassProductModeration(role: string | null | undefined): boolean {
  return PRODUCT_MODERATION_BYPASS_ROLES.has(role ?? "");
}

export async function getModerationSettings(): Promise<ModerationSettings> {
  const [row] = await db
    .select({
      productModerationEnabled: appSettings.productModerationEnabled,
      remoderateOnEdit: appSettings.remoderateOnEdit,
    })
    .from(appSettings)
    .where(eq(appSettings.id, APP_SETTINGS_SINGLETON_ID))
    .limit(1);

  if (!row) {
    return DEFAULT_MODERATION_SETTINGS;
  }

  return row;
}
