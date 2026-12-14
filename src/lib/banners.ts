import "server-only";

import { unstable_cache } from "next/cache";
import { and, asc, eq, gte, isNull, lte, or } from "drizzle-orm";
import { db } from "@/db";
import { banners } from "@/db/schema";
import type { PublicBannerItem } from "@/types/admin-banners";

export const BANNERS_TAG = "banners";
const REVALIDATE_SECONDS = 60;

export interface ActiveHomepageBanners {
    large: PublicBannerItem[];
    small: PublicBannerItem[];
}

export const getActiveHomepageBanners = unstable_cache(
    async (): Promise<ActiveHomepageBanners> => {
        const now = new Date();

        const rows = await db
            .select({
                id: banners.id,
                slot: banners.slot,
                imageUrl: banners.imageUrl,
                alt: banners.alt,
                href: banners.href,
                openInNewTab: banners.openInNewTab,
            })
            .from(banners)
            .where(
                and(
                    eq(banners.isActive, true),
                    or(isNull(banners.startsAt), lte(banners.startsAt, now)),
                    or(isNull(banners.endsAt), gte(banners.endsAt, now)),
                ),
            )
            .orderBy(asc(banners.position), asc(banners.createdAt));

        const large: PublicBannerItem[] = [];
        const small: PublicBannerItem[] = [];

        for (const row of rows) {
            if (row.slot === "large") {
                large.push(row);
            } else {
                small.push(row);
            }
        }

        return { large, small };
    },
    ["active-homepage-banners"],
    { revalidate: REVALIDATE_SECONDS, tags: [BANNERS_TAG] },
);
