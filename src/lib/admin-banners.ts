import "server-only";

import { revalidatePath, revalidateTag } from "next/cache";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { banners } from "@/db/schema";
import { getAdminActor, type AdminActor } from "@/lib/admin-user-restrictions";
import { BANNERS_TAG } from "@/lib/banners";
import { UUID_PATTERN } from "@/lib/products";
import type {
    AdminBannerItem,
    AdminBannerPayload,
    BannerSlot,
} from "@/types/admin-banners";
import type { AdminUserRole } from "@/types/admin-users";

const BANNER_ADMIN_ROLES: ReadonlySet<AdminUserRole> = new Set([
    "admin",
    "superadmin",
]);

export type AdminBannersActorResult =
    | { status: "ok"; actor: AdminActor }
    | { status: "unauthorized" }
    | { status: "forbidden" };

export class AdminBannerNotFoundError extends Error {
    constructor() {
        super("Баннер не найден.");
        this.name = "AdminBannerNotFoundError";
    }
}

export class AdminBannerReorderConflictError extends Error {
    constructor(message = "Список баннеров изменился. Обновите страницу и попробуйте снова.") {
        super(message);
        this.name = "AdminBannerReorderConflictError";
    }
}

export async function getBannerAdminActor(): Promise<AdminBannersActorResult> {
    const result = await getAdminActor();
    if (result.status !== "ok") {
        return result;
    }

    if (!BANNER_ADMIN_ROLES.has(result.actor.role)) {
        return { status: "forbidden" };
    }

    return result;
}

function invalidateBannerCaches() {
    revalidateTag(BANNERS_TAG, { expire: 0 });
    revalidatePath("/");
    revalidatePath("/adminka/banners");
}

function serializeBanner(row: typeof banners.$inferSelect): AdminBannerItem {
    return {
        id: row.id,
        slot: row.slot,
        imageUrl: row.imageUrl,
        alt: row.alt,
        href: row.href ?? null,
        openInNewTab: row.openInNewTab,
        isActive: row.isActive,
        position: row.position,
        startsAt: row.startsAt ? row.startsAt.toISOString() : null,
        endsAt: row.endsAt ? row.endsAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
    };
}

export async function getAdminBanners(): Promise<AdminBannerItem[]> {
    const rows = await db
        .select()
        .from(banners)
        .orderBy(asc(banners.slot), asc(banners.position), asc(banners.createdAt));

    return rows.map(serializeBanner);
}

export async function getAdminBannersPageData(): Promise<{
    items: AdminBannerItem[];
    serverNowMs: number;
}> {
    const items = await getAdminBanners();
    return { items, serverNowMs: Date.now() };
}

export async function createAdminBanner(
    payload: AdminBannerPayload,
    actorId: string,
): Promise<AdminBannerItem> {
    const created = await db.transaction(async (tx) => {
        const [maxRow] = await tx
            .select({
                maxPos: sql<number>`coalesce(max(${banners.position}), -1)::int`,
            })
            .from(banners)
            .where(eq(banners.slot, payload.slot));

        const nextPosition = (maxRow?.maxPos ?? -1) + 1;

        const [inserted] = await tx
            .insert(banners)
            .values({
                slot: payload.slot,
                imageUrl: payload.imageUrl,
                alt: payload.alt,
                href: payload.href,
                openInNewTab: payload.openInNewTab,
                isActive: payload.isActive,
                position: nextPosition,
                startsAt: payload.startsAt,
                endsAt: payload.endsAt,
                createdBy: actorId,
            })
            .returning();

        return inserted;
    });

    invalidateBannerCaches();
    return serializeBanner(created);
}

export async function updateAdminBanner(
    id: string,
    payload: AdminBannerPayload,
): Promise<AdminBannerItem> {
    if (!UUID_PATTERN.test(id)) {
        throw new AdminBannerNotFoundError();
    }

    const updated = await db.transaction(async (tx) => {
        const [existing] = await tx
            .select()
            .from(banners)
            .where(eq(banners.id, id))
            .limit(1);

        if (!existing) {
            throw new AdminBannerNotFoundError();
        }

        let nextPosition = existing.position;
        const slotChanged = existing.slot !== payload.slot;

        if (slotChanged) {
            const [maxRow] = await tx
                .select({
                    maxPos: sql<number>`coalesce(max(${banners.position}), -1)::int`,
                })
                .from(banners)
                .where(eq(banners.slot, payload.slot));

            nextPosition = (maxRow?.maxPos ?? -1) + 1;
        }

        const [saved] = await tx
            .update(banners)
            .set({
                slot: payload.slot,
                imageUrl: payload.imageUrl,
                alt: payload.alt,
                href: payload.href,
                openInNewTab: payload.openInNewTab,
                isActive: payload.isActive,
                position: nextPosition,
                startsAt: payload.startsAt,
                endsAt: payload.endsAt,
                updatedAt: new Date(),
            })
            .where(eq(banners.id, id))
            .returning();

        if (slotChanged) {
            const remainingInOldSlot = await tx
                .select({ id: banners.id })
                .from(banners)
                .where(eq(banners.slot, existing.slot))
                .orderBy(asc(banners.position), asc(banners.createdAt));

            for (let index = 0; index < remainingInOldSlot.length; index += 1) {
                await tx
                    .update(banners)
                    .set({ position: index })
                    .where(eq(banners.id, remainingInOldSlot[index].id));
            }
        }

        return saved;
    });

    invalidateBannerCaches();
    return serializeBanner(updated);
}

export async function toggleAdminBannerActive(
    id: string,
    isActive: boolean,
): Promise<AdminBannerItem> {
    if (!UUID_PATTERN.test(id)) {
        throw new AdminBannerNotFoundError();
    }

    const [updated] = await db
        .update(banners)
        .set({
            isActive,
            updatedAt: new Date(),
        })
        .where(eq(banners.id, id))
        .returning();

    if (!updated) {
        throw new AdminBannerNotFoundError();
    }

    invalidateBannerCaches();
    return serializeBanner(updated);
}

export async function deleteAdminBanner(id: string): Promise<{ deletedId: string }> {
    if (!UUID_PATTERN.test(id)) {
        throw new AdminBannerNotFoundError();
    }

    await db.transaction(async (tx) => {
        const [deleted] = await tx
            .delete(banners)
            .where(eq(banners.id, id))
            .returning({ id: banners.id, slot: banners.slot });

        if (!deleted) {
            throw new AdminBannerNotFoundError();
        }

        const remaining = await tx
            .select({ id: banners.id })
            .from(banners)
            .where(eq(banners.slot, deleted.slot))
            .orderBy(asc(banners.position), asc(banners.createdAt));

        for (let index = 0; index < remaining.length; index += 1) {
            await tx
                .update(banners)
                .set({ position: index })
                .where(eq(banners.id, remaining[index].id));
        }
    });

    invalidateBannerCaches();
    return { deletedId: id };
}

export async function reorderAdminBanners(
    slot: BannerSlot,
    orderedIds: string[],
): Promise<AdminBannerItem[]> {
    if (
        orderedIds.length === 0 ||
        orderedIds.some((id) => !UUID_PATTERN.test(id))
    ) {
        throw new AdminBannerReorderConflictError("Передан некорректный список баннеров.");
    }

    const uniqueIds = new Set(orderedIds);
    if (uniqueIds.size !== orderedIds.length) {
        throw new AdminBannerReorderConflictError("Список баннеров содержит дубликаты.");
    }

    const reordered = await db.transaction(async (tx) => {
        const currentRows = await tx
            .select({ id: banners.id })
            .from(banners)
            .where(eq(banners.slot, slot));

        if (currentRows.length !== orderedIds.length) {
            throw new AdminBannerReorderConflictError();
        }

        const currentSet = new Set(currentRows.map((row) => row.id));
        for (const id of orderedIds) {
            if (!currentSet.has(id)) {
                throw new AdminBannerReorderConflictError();
            }
        }

        const now = new Date();
        for (let index = 0; index < orderedIds.length; index += 1) {
            await tx
                .update(banners)
                .set({ position: index, updatedAt: now })
                .where(eq(banners.id, orderedIds[index]));
        }

        const updatedRows = await tx
            .select()
            .from(banners)
            .where(eq(banners.slot, slot))
            .orderBy(asc(banners.position), asc(banners.createdAt));

        return updatedRows.map(serializeBanner);
    });

    invalidateBannerCaches();
    return reordered;
}
