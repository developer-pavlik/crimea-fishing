import "server-only";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { and, asc, eq, isNull, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { categories, products, users } from "@/db/schema";
import { getAdminActor } from "@/lib/admin-user-restrictions";
import { getModerationSettings } from "@/lib/moderation";
import { CURSOR_TIMESTAMP_PATTERN, UUID_PATTERN } from "@/lib/products";
import {
    DEFAULT_ADMIN_PRODUCTS_CATEGORY,
    DEFAULT_ADMIN_PRODUCTS_CONDITION,
    DEFAULT_ADMIN_PRODUCTS_SELLER,
    DEFAULT_ADMIN_PRODUCTS_SORT,
    DEFAULT_ADMIN_PRODUCTS_STATUS,
    DEFAULT_ADMIN_PRODUCTS_VISIBILITY,
    MAX_MODERATION_REASON_LENGTH,
    UNCATEGORIZED_CATEGORY_FILTER,
    isAdminProductsStatusFilter,
    isAdminProductsVisibilityFilter,
    normalizeAdminProductsSearch,
    type AdminModerationSettingsData,
    type AdminProductCategoryOption,
    type AdminProductGridItem,
    type AdminProductStatusCounts,
    type AdminProductsConditionFilter,
    type AdminProductsPage,
    type AdminProductsSort,
    type AdminProductsStatusFilter,
    type AdminProductsVisibilityFilter,
} from "@/types/admin-products";
import {
    DEFAULT_USER_NAME,
    type AdminCurrentActor,
    type AdminUserGridItem,
} from "@/types/admin-users";

export const ADMIN_PRODUCTS_PER_PAGE = 24;

export class InvalidAdminProductsCursorError extends Error {
    constructor() {
        super("Некорректный курсор списка товаров.");
        this.name = "InvalidAdminProductsCursorError";
    }
}

export class AdminProductsQueryError extends Error {
    constructor(readonly cause: unknown) {
        super("Не удалось выполнить запрос списка товаров.");
        this.name = "AdminProductsQueryError";
    }
}

export class AdminProductNotFoundError extends Error {
    constructor() {
        super("Товар не найден.");
        this.name = "AdminProductNotFoundError";
    }
}

interface AdminProductsCursor {
    sort: AdminProductsSort;
    id: string;
    createdAt?: string;
    price?: number;
}

function encodeCursor(cursor: AdminProductsCursor): string {
    return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

function decodeCursor(
    value: string,
    sort: AdminProductsSort,
): AdminProductsCursor {
    if (value.length > 512) {
        throw new InvalidAdminProductsCursorError();
    }

    let parsed: unknown;

    try {
        parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    } catch {
        throw new InvalidAdminProductsCursorError();
    }

    if (
        typeof parsed !== "object" ||
        parsed === null ||
        !("sort" in parsed) ||
        parsed.sort !== sort ||
        !("id" in parsed) ||
        typeof parsed.id !== "string" ||
        !UUID_PATTERN.test(parsed.id)
    ) {
        throw new InvalidAdminProductsCursorError();
    }

    const { id } = parsed;

    if (sort === "newest" || sort === "oldest") {
        if (
            !("createdAt" in parsed) ||
            typeof parsed.createdAt !== "string" ||
            !CURSOR_TIMESTAMP_PATTERN.test(parsed.createdAt) ||
            !Number.isFinite(Date.parse(parsed.createdAt))
        ) {
            throw new InvalidAdminProductsCursorError();
        }

        return { sort, id, createdAt: parsed.createdAt };
    }

    if (
        !("price" in parsed) ||
        typeof parsed.price !== "number" ||
        !Number.isSafeInteger(parsed.price) ||
        parsed.price < 0
    ) {
        throw new InvalidAdminProductsCursorError();
    }

    return { sort, id, price: parsed.price };
}

function escapeLike(value: string): string {
    return value.replace(/[\\%_]/g, "\\$&");
}

function normalizeSpecifications(value: unknown): Record<string, string> {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return {};
    }

    const result: Record<string, string> = {};
    for (const [key, val] of Object.entries(value)) {
        if (typeof val === "string") {
            result[key] = val;
        }
    }
    return result;
}

export function isValidAdminProductsCategoryFilter(value: string): boolean {
    return (
        value === DEFAULT_ADMIN_PRODUCTS_CATEGORY ||
        value === UNCATEGORIZED_CATEGORY_FILTER ||
        UUID_PATTERN.test(value)
    );
}

export function isValidAdminProductsSellerFilter(value: string): boolean {
    return (
        value === DEFAULT_ADMIN_PRODUCTS_SELLER ||
        UUID_PATTERN.test(value)
    );
}

export async function getAdminProductStatusCounts(): Promise<AdminProductStatusCounts> {
    const [row] = await db
        .select({
            all: sql<string>`count(*)`,
            pending: sql<string>`count(*) filter (where ${products.moderationStatus} = 'pending')`,
            approved: sql<string>`count(*) filter (where ${products.moderationStatus} = 'approved')`,
            rejected: sql<string>`count(*) filter (where ${products.moderationStatus} = 'rejected')`,
        })
        .from(products);

    return {
        all: Number(row?.all ?? 0),
        pending: Number(row?.pending ?? 0),
        approved: Number(row?.approved ?? 0),
        rejected: Number(row?.rejected ?? 0),
    };
}

export async function getAdminProductCategories(): Promise<
    AdminProductCategoryOption[]
> {
    return db
        .select({
            id: categories.id,
            name: categories.name,
        })
        .from(categories)
        .where(isNull(categories.parentId))
        .orderBy(asc(categories.name), asc(categories.id));
}

export interface AdminProductsPageOptions {
    cursor?: string | null;
    search?: string;
    status?: AdminProductsStatusFilter;
    visibility?: AdminProductsVisibilityFilter;
    category?: string;
    seller?: string;
    condition?: AdminProductsConditionFilter;
    sort?: AdminProductsSort;
    includeCounts?: boolean;
}

export async function getAdminProductsPage({
    cursor: cursorValue = null,
    search: rawSearch = "",
    status = DEFAULT_ADMIN_PRODUCTS_STATUS,
    visibility = DEFAULT_ADMIN_PRODUCTS_VISIBILITY,
    category = DEFAULT_ADMIN_PRODUCTS_CATEGORY,
    seller = DEFAULT_ADMIN_PRODUCTS_SELLER,
    condition = DEFAULT_ADMIN_PRODUCTS_CONDITION,
    sort = DEFAULT_ADMIN_PRODUCTS_SORT,
    includeCounts = false,
}: AdminProductsPageOptions = {}): Promise<AdminProductsPage> {
    const cursor =
        cursorValue === null ? null : decodeCursor(cursorValue, sort);
    const search = normalizeAdminProductsSearch(rawSearch);

    const normalizedCreatedAt = sql<Date>`coalesce(
        ${products.createdAt},
        '1970-01-01 00:00:00+00'::timestamptz
    )`;

    let statusCondition: SQL | undefined;
    if (status !== "all") {
        statusCondition = eq(products.moderationStatus, status);
    }

    let visibilityCondition: SQL | undefined;
    if (visibility === "visible") {
        visibilityCondition = eq(products.isHidden, false);
    } else if (visibility === "hidden") {
        visibilityCondition = eq(products.isHidden, true);
    }

    let categoryCondition: SQL | undefined;
    if (category === UNCATEGORIZED_CATEGORY_FILTER) {
        categoryCondition = isNull(products.categoryId);
    } else if (category !== DEFAULT_ADMIN_PRODUCTS_CATEGORY) {
        categoryCondition = eq(products.categoryId, category);
    }

    let sellerCondition: SQL | undefined;
    if (seller !== DEFAULT_ADMIN_PRODUCTS_SELLER) {
        sellerCondition = eq(products.seller, seller);
    }

    let conditionFilter: SQL | undefined;
    if (condition !== "all") {
        conditionFilter = eq(products.condition, condition);
    }

    let searchCondition: SQL | undefined;
    if (search.length > 0) {
        const pattern = `%${escapeLike(search)}%`;
        searchCondition = sql`(
            ${products.title} ilike ${pattern}
            OR ${products.id}::text ilike ${pattern}
        )`;
    }

    let cursorCondition: SQL | undefined;
    let orderBy: SQL[];

    if (sort === "newest" || sort === "oldest") {
        const ascending = sort === "oldest";
        orderBy = [
            ascending
                ? sql`${normalizedCreatedAt} asc`
                : sql`${normalizedCreatedAt} desc`,
            ascending ? sql`${products.id} asc` : sql`${products.id} desc`,
        ];

        if (cursor?.createdAt) {
            const cursorDate = sql`(${cursor.createdAt})::timestamptz`;
            cursorCondition = ascending
                ? sql`(
                    ${normalizedCreatedAt} > ${cursorDate}
                    OR (${normalizedCreatedAt} = ${cursorDate} AND ${products.id} > ${cursor.id})
                )`
                : sql`(
                    ${normalizedCreatedAt} < ${cursorDate}
                    OR (${normalizedCreatedAt} = ${cursorDate} AND ${products.id} < ${cursor.id})
                )`;
        }
    } else {
        const ascending = sort === "price_asc";
        orderBy = [
            ascending ? sql`${products.price} asc` : sql`${products.price} desc`,
            ascending ? sql`${products.id} asc` : sql`${products.id} desc`,
        ];

        if (cursor?.price !== undefined) {
            cursorCondition = ascending
                ? sql`(
                    ${products.price} > ${cursor.price}
                    OR (${products.price} = ${cursor.price} AND ${products.id} > ${cursor.id})
                )`
                : sql`(
                    ${products.price} < ${cursor.price}
                    OR (${products.price} = ${cursor.price} AND ${products.id} < ${cursor.id})
                )`;
        }
    }

    const sellerUser = alias(users, "seller_user");
    const moderatorUser = alias(users, "moderator_user");

    try {
        const [rows, statusCounts] = await Promise.all([
            db
                .select({
                    id: products.id,
                    title: products.title,
                    price: products.price,
                    condition: products.condition,
                    imagesUrl: products.imagesUrl,
                    description: products.description,
                    specifications: products.specifications,
                    deliveryMethods: products.deliveryMethods,
                    categoryId: products.categoryId,
                    categoryName: categories.name,
                    moderationStatus: products.moderationStatus,
                    moderationReason: products.moderationReason,
                    moderatedAt: products.moderatedAt,
                    moderatedByUsername: moderatorUser.username,
                    isHidden: products.isHidden,
                    hiddenAt: products.hiddenAt,
                    publishedAt: products.publishedAt,
                    createdAt: products.createdAt,
                    sellerId: sellerUser.id,
                    sellerUsername: sellerUser.username,
                    sellerPhotoUrl: sellerUser.photoUrl,
                    sellerCity: sellerUser.city,
                    cursorCreatedAt: sql<string>`to_char(
                        ${normalizedCreatedAt} at time zone 'UTC',
                        'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'
                    )`,
                })
                .from(products)
                .innerJoin(sellerUser, eq(sellerUser.id, products.seller))
                .leftJoin(categories, eq(categories.id, products.categoryId))
                .leftJoin(
                    moderatorUser,
                    eq(moderatorUser.id, products.moderatedBy),
                )
                .where(
                    and(
                        statusCondition,
                        visibilityCondition,
                        categoryCondition,
                        sellerCondition,
                        conditionFilter,
                        searchCondition,
                        cursorCondition,
                    ),
                )
                .orderBy(...orderBy)
                .limit(ADMIN_PRODUCTS_PER_PAGE + 1),
            includeCounts ? getAdminProductStatusCounts() : Promise.resolve(undefined),
        ]);

        const hasMore = rows.length > ADMIN_PRODUCTS_PER_PAGE;
        const pageRows = rows.slice(0, ADMIN_PRODUCTS_PER_PAGE);
        const lastRow = pageRows.at(-1);

        const items: AdminProductGridItem[] = pageRows.map((row) => ({
            id: row.id,
            title: row.title,
            price: Number(row.price),
            condition: row.condition,
            imagesUrl: row.imagesUrl ?? [],
            description: row.description,
            specifications: normalizeSpecifications(row.specifications),
            deliveryMethods: row.deliveryMethods ?? {
                pickup: true,
                carrier: false,
            },
            categoryId: row.categoryId,
            categoryName: row.categoryName ?? null,
            moderationStatus: row.moderationStatus,
            moderationReason: row.moderationReason,
            moderatedAt: row.moderatedAt ? row.moderatedAt.toISOString() : null,
            moderatedByName: row.moderatedByUsername?.trim() || null,
            isHidden: row.isHidden,
            hiddenAt: row.hiddenAt ? row.hiddenAt.toISOString() : null,
            publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
            createdAt: (row.createdAt ?? new Date(0)).toISOString(),
            seller: {
                id: row.sellerId,
                name: row.sellerUsername?.trim() || DEFAULT_USER_NAME,
                photoUrl: row.sellerPhotoUrl,
                city: row.sellerCity,
            },
        }));

        return {
            items,
            hasMore,
            nextCursor:
                hasMore && lastRow
                    ? encodeCursor(
                          sort === "newest" || sort === "oldest"
                              ? {
                                    sort,
                                    id: lastRow.id,
                                    createdAt: lastRow.cursorCreatedAt,
                                }
                              : {
                                    sort,
                                    id: lastRow.id,
                                    price: Number(lastRow.price),
                                },
                      )
                    : null,
            ...(statusCounts ? { statusCounts } : {}),
        };
    } catch (error) {
        throw new AdminProductsQueryError(error);
    }
}

export interface ModerateAdminProductResult {
    id: string;
    moderationStatus: "approved" | "rejected";
    moderationReason: string | null;
    moderatedAt: string;
    moderatedByName: string | null;
    publishedAt: string | null;
    statusCounts: AdminProductStatusCounts;
}

export async function moderateAdminProduct(params: {
    productId: string;
    status: "approved" | "rejected";
    reason?: string | null;
    actorId: string;
}): Promise<ModerateAdminProductResult> {
    const { productId, status, actorId } = params;
    const trimmedReason =
        status === "rejected" && typeof params.reason === "string"
            ? params.reason.trim().slice(0, MAX_MODERATION_REASON_LENGTH) || null
            : null;
    const now = new Date();

    const [updated] = await db
        .update(products)
        .set({
            moderationStatus: status,
            moderatedBy: actorId,
            moderatedAt: now,
            moderationReason: trimmedReason,
            publishedAt: status === "approved" ? now : null,
            updatedAt: now,
        })
        .where(eq(products.id, productId))
        .returning({
            id: products.id,
            categoryId: products.categoryId,
            moderationStatus: products.moderationStatus,
            moderationReason: products.moderationReason,
            moderatedAt: products.moderatedAt,
            publishedAt: products.publishedAt,
        });

    if (!updated) {
        throw new AdminProductNotFoundError();
    }

    const [[actorRow], statusCounts, categoryRow] = await Promise.all([
        db
            .select({ username: users.username })
            .from(users)
            .where(eq(users.id, actorId))
            .limit(1),
        getAdminProductStatusCounts(),
        updated.categoryId
            ? db
                  .select({ slug: categories.slug })
                  .from(categories)
                  .where(eq(categories.id, updated.categoryId))
                  .limit(1)
            : Promise.resolve([]),
    ]);

    revalidatePath("/");
    revalidatePath("/profile");
    revalidatePath("/products/new");
    revalidatePath("/products/used");
    revalidatePath("/products/free");
    revalidatePath(`/product/${updated.id}`);
    revalidatePath("/adminka/products");

    const categorySlug = categoryRow[0]?.slug;
    if (categorySlug) {
        revalidatePath(`/catalog/${categorySlug}`);
    }

    return {
        id: updated.id,
        moderationStatus: status,
        moderationReason: updated.moderationReason,
        moderatedAt: (updated.moderatedAt ?? now).toISOString(),
        moderatedByName: actorRow?.username?.trim() || null,
        publishedAt: updated.publishedAt ? updated.publishedAt.toISOString() : null,
        statusCounts,
    };
}

export async function getInitialAdminProductsHeader(): Promise<
    | {
          ok: true;
          actor: AdminCurrentActor;
          moderationSettings: AdminModerationSettingsData;
      }
    | { ok: false }
> {
    try {
        const actorResult = await getAdminActor();
        if (actorResult.status !== "ok") {
            return { ok: false };
        }

        const moderationSettings = await getModerationSettings();

        return {
            ok: true,
            actor: {
                id: actorResult.actor.id,
                role: actorResult.actor.role,
            },
            moderationSettings,
        };
    } catch (error) {
        unstable_rethrow(error);
        console.error("Failed to load admin products header data", error);
        return { ok: false };
    }
}

async function getAdminProductSellerOption(
    sellerId: string,
): Promise<AdminUserGridItem | null> {
    if (!UUID_PATTERN.test(sellerId)) {
        return null;
    }

    const [row] = await db
        .select({
            id: users.id,
            username: users.username,
            photoUrl: users.photoUrl,
            role: users.role,
            telegramId: users.telegramId,
            city: users.city,
            about: users.about,
            createdAt: users.createdAt,
            productsCount: sql<number>`(
                select count(*)::int
                from ${products}
                where ${products.seller} = ${users.id}
            )`,
        })
        .from(users)
        .where(eq(users.id, sellerId))
        .limit(1);

    if (!row) {
        return null;
    }

    return {
        id: row.id,
        name: row.username?.trim() || DEFAULT_USER_NAME,
        photoUrl: row.photoUrl,
        role: row.role,
        telegramId: row.telegramId === null ? null : row.telegramId.toString(),
        city: row.city,
        about: row.about,
        productsCount: Number(row.productsCount ?? 0),
        hasActiveRestrictions: false,
        createdAt: (row.createdAt ?? new Date(0)).toISOString(),
    };
}

export async function getInitialAdminProductsPage(options?: {
    seller?: string;
    status?: AdminProductsStatusFilter;
    visibility?: AdminProductsVisibilityFilter;
}): Promise<
    | {
          ok: true;
          page: AdminProductsPage;
          statusCounts: AdminProductStatusCounts;
          categories: AdminProductCategoryOption[];
          actor: AdminCurrentActor;
          selectedSeller: AdminUserGridItem | null;
      }
    | { ok: false }
> {
    try {
        const actorResult = await getAdminActor();
        if (actorResult.status !== "ok") {
            return { ok: false };
        }

        const seller =
            options?.seller && isValidAdminProductsSellerFilter(options.seller)
                ? options.seller
                : DEFAULT_ADMIN_PRODUCTS_SELLER;

        const status =
            options?.status && isAdminProductsStatusFilter(options.status)
                ? options.status
                : DEFAULT_ADMIN_PRODUCTS_STATUS;

        const visibility =
            options?.visibility &&
            isAdminProductsVisibilityFilter(options.visibility)
                ? options.visibility
                : DEFAULT_ADMIN_PRODUCTS_VISIBILITY;

        const [page, statusCounts, categoryOptions, selectedSeller] =
            await Promise.all([
                getAdminProductsPage({
                    cursor: null,
                    seller,
                    status,
                    visibility,
                }),
                getAdminProductStatusCounts(),
                getAdminProductCategories(),
                seller !== DEFAULT_ADMIN_PRODUCTS_SELLER
                    ? getAdminProductSellerOption(seller)
                    : Promise.resolve(null),
            ]);

        return {
            ok: true,
            page,
            statusCounts,
            categories: categoryOptions,
            actor: {
                id: actorResult.actor.id,
                role: actorResult.actor.role,
            },
            selectedSeller,
        };
    } catch (error) {
        unstable_rethrow(error);
        console.error("Failed to load initial admin products page", error);
        return { ok: false };
    }
}
