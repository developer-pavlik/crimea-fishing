import "server-only";

import { revalidatePath, revalidateTag } from "next/cache";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { getAdminActor, type AdminActor } from "@/lib/admin-user-restrictions";
import { CATEGORIES_TAG } from "@/lib/categories";
import { UUID_PATTERN } from "@/lib/products";
import type {
    AdminCategoryItem,
    AdminCategoryPayload,
} from "@/types/admin-categories";
import type { AdminUserRole } from "@/types/admin-users";

const CATEGORY_ADMIN_ROLES: ReadonlySet<AdminUserRole> = new Set([
    "admin",
    "superadmin",
]);

export type AdminCategoriesActorResult =
    | { status: "ok"; actor: AdminActor }
    | { status: "unauthorized" }
    | { status: "forbidden" };

export class AdminCategoryNotFoundError extends Error {
    constructor() {
        super("Категория не найдена.");
        this.name = "AdminCategoryNotFoundError";
    }
}

export class AdminCategorySlugConflictError extends Error {
    constructor() {
        super("Категория с таким slug уже существует.");
        this.name = "AdminCategorySlugConflictError";
    }
}

export async function getCategoryAdminActor(): Promise<AdminCategoriesActorResult> {
    const result = await getAdminActor();
    if (result.status !== "ok") {
        return result;
    }

    if (!CATEGORY_ADMIN_ROLES.has(result.actor.role)) {
        return { status: "forbidden" };
    }

    return result;
}

export function canManageAdminCategories(role: AdminUserRole): boolean {
    return CATEGORY_ADMIN_ROLES.has(role);
}

function isSlugUniqueViolation(error: unknown): boolean {
    if (!error || typeof error !== "object") {
        return false;
    }

    const pgError = error as {
        code?: string;
        constraint?: string;
        cause?: { code?: string; constraint?: string };
    };
    const code = pgError.code ?? pgError.cause?.code;
    const constraint = pgError.constraint ?? pgError.cause?.constraint;

    return code === "23505" && (!constraint || constraint === "categories_slug_key");
}

function invalidateCategoryCaches(slugs: Array<string | null | undefined> = []) {
    revalidateTag(CATEGORIES_TAG, { expire: 0 });
    revalidatePath("/adminka/categories");

    const uniqueSlugs = new Set(
        slugs.filter((slug): slug is string => Boolean(slug && slug.trim())),
    );
    for (const slug of uniqueSlugs) {
        revalidatePath(`/catalog/${slug}`);
    }
}

export async function getAdminCategories(): Promise<AdminCategoryItem[]> {
    const rows = await db
        .select({
            id: categories.id,
            name: categories.name,
            slug: categories.slug,
            icon: categories.icon,
            description: categories.description,
            productsCount: sql<number>`count(${products.id})::int`,
        })
        .from(categories)
        .leftJoin(products, eq(products.categoryId, categories.id))
        .where(isNull(categories.parentId))
        .groupBy(categories.id)
        .orderBy(asc(categories.name), asc(categories.id));

    return rows;
}

export async function createAdminCategory(
    payload: AdminCategoryPayload,
): Promise<AdminCategoryItem> {
    try {
        const [created] = await db
            .insert(categories)
            .values({
                name: payload.name,
                slug: payload.slug,
                icon: payload.icon,
                description: payload.description,
                parentId: null,
            })
            .returning({
                id: categories.id,
                name: categories.name,
                slug: categories.slug,
                icon: categories.icon,
                description: categories.description,
            });

        invalidateCategoryCaches([created.slug]);

        return {
            ...created,
            productsCount: 0,
        };
    } catch (error) {
        if (isSlugUniqueViolation(error)) {
            throw new AdminCategorySlugConflictError();
        }
        throw error;
    }
}

export async function updateAdminCategory(
    categoryId: string,
    payload: AdminCategoryPayload,
): Promise<AdminCategoryItem> {
    if (!UUID_PATTERN.test(categoryId)) {
        throw new AdminCategoryNotFoundError();
    }

    const [existing] = await db
        .select({
            id: categories.id,
            slug: categories.slug,
        })
        .from(categories)
        .where(and(eq(categories.id, categoryId), isNull(categories.parentId)))
        .limit(1);

    if (!existing) {
        throw new AdminCategoryNotFoundError();
    }

    try {
        const [updated] = await db
            .update(categories)
            .set({
                name: payload.name,
                slug: payload.slug,
                icon: payload.icon,
                description: payload.description,
            })
            .where(and(eq(categories.id, categoryId), isNull(categories.parentId)))
            .returning({
                id: categories.id,
                name: categories.name,
                slug: categories.slug,
                icon: categories.icon,
                description: categories.description,
            });

        if (!updated) {
            throw new AdminCategoryNotFoundError();
        }

        const [countRow] = await db
            .select({
                productsCount: sql<number>`count(${products.id})::int`,
            })
            .from(products)
            .where(eq(products.categoryId, categoryId));

        invalidateCategoryCaches([existing.slug, updated.slug]);

        return {
            ...updated,
            productsCount: countRow?.productsCount ?? 0,
        };
    } catch (error) {
        if (isSlugUniqueViolation(error)) {
            throw new AdminCategorySlugConflictError();
        }
        throw error;
    }
}

export async function deleteAdminCategory(
    categoryId: string,
): Promise<{ id: string }> {
    if (!UUID_PATTERN.test(categoryId)) {
        throw new AdminCategoryNotFoundError();
    }

    const [deleted] = await db
        .delete(categories)
        .where(and(eq(categories.id, categoryId), isNull(categories.parentId)))
        .returning({
            id: categories.id,
            slug: categories.slug,
        });

    if (!deleted) {
        throw new AdminCategoryNotFoundError();
    }

    invalidateCategoryCaches([deleted.slug]);

    return { id: deleted.id };
}
