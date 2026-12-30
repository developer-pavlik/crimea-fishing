import "server-only";

import { and, desc, eq, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, favorites, products, users } from "@/db/schema";
import type { ProductPage } from "@/types/product-catalog";
import type { ProductCondition } from "@/types/product-form";
import type { ProductModerationStatus } from "@/types/product-moderation";
import type { ProfileProductStatus } from "@/lib/profile-filters";

export const PRODUCTS_PER_PAGE = 20;
const PRODUCT_MANAGER_ROLES = new Set(["moderator", "admin", "superadmin"]);

export function canManageAnyProduct(role: string | null | undefined): boolean {
    return PRODUCT_MANAGER_ROLES.has(role ?? "");
}
export const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isProductId(value: string) {
    return UUID_PATTERN.test(value);
}

interface ProductCursor {
    createdAt: string;
    id: string;
}

export type ProductCategory = "free" | "new" | "used";

export function isProductCategory(value: string): value is ProductCategory {
    return value === "free" || value === "new" || value === "used";
}

export const CURSOR_TIMESTAMP_PATTERN =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;

export class InvalidProductCursorError extends Error {
    constructor() {
        super("Некорректный курсор списка товаров.");
        this.name = "InvalidProductCursorError";
    }
}

export class ProductQueryError extends Error {
    constructor(readonly cause: unknown) {
        super("Не удалось выполнить запрос списка товаров.");
        this.name = "ProductQueryError";
    }
}

export class ProductDetailsQueryError extends Error {
    constructor(readonly cause: unknown) {
        super("Не удалось выполнить запрос товара.");
        this.name = "ProductDetailsQueryError";
    }
}

export interface ProductDetails {
    id: string;
    title: string;
    price: number;
    condition: ProductCondition;
    category: { name: string; slug: string | null; icon: string | null } | null;
    imagesUrl: string[];
    description: string | null;
    specifications: Record<string, string>;
    deliveryMethods: { pickup: boolean; carrier: boolean };
    isFavorite: boolean;
    isOwner: boolean;
    canManage: boolean;
    moderationStatus: ProductModerationStatus;
    moderationReason: string | null;
    isHidden: boolean;
    publishedAt: string | null;
    author: {
        id: string;
        name: string;
        avatarUrl: string | null;
        city: string | null;
    };
}

function normalizeSpecifications(value: unknown): Record<string, string> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return {};
    }

    return Object.fromEntries(
        Object.entries(value).filter(
            ([key, item]) => key.trim().length > 0 && typeof item === "string",
        ),
    );
}

export type ProductViewResult =
    | { status: "found"; product: ProductDetails }
    | { status: "hidden" }
    | { status: "not_found" };

export async function getProductViewById(
    productId: string,
    userId?: string,
): Promise<ProductViewResult> {
    if (!isProductId(productId)) {
        return { status: "not_found" };
    }

    const favoriteExpression = userId
        ? sql<boolean>`exists (
              select 1
              from ${favorites}
              where ${favorites.userId} = ${userId}
                and ${favorites.productId} = ${products.id}
          )`
        : sql<boolean>`false`;

    try {
        const [viewer] = userId
            ? await db
                  .select({ role: users.role })
                  .from(users)
                  .where(eq(users.id, userId))
                  .limit(1)
            : [undefined];
        const [row] = await db
            .select({
                id: products.id,
                title: products.title,
                price: products.price,
                condition: products.condition,
                categoryName: categories.name,
                categorySlug: categories.slug,
                categoryIcon: categories.icon,
                imagesUrl: products.imagesUrl,
                description: products.description,
                specifications: products.specifications,
                deliveryMethods: products.deliveryMethods,
                moderationStatus: products.moderationStatus,
                moderationReason: products.moderationReason,
                isHidden: products.isHidden,
                publishedAt: products.publishedAt,
                isFavorite: favoriteExpression,
                sellerId: products.seller,
                sellerName: users.username,
                sellerAvatarUrl: users.photoUrl,
                sellerCity: users.city,
            })
            .from(products)
            .innerJoin(users, eq(products.seller, users.id))
            .leftJoin(categories, eq(products.categoryId, categories.id))
            .where(eq(products.id, productId))
            .limit(1);

        if (!row) {
            return { status: "not_found" };
        }

        const isOwner = userId === row.sellerId;
        const canManage = isOwner || canManageAnyProduct(viewer?.role);

        if (row.moderationStatus !== "approved" && !canManage) {
            return { status: "not_found" };
        }

        if (row.isHidden && !canManage) {
            return { status: "hidden" };
        }

        return {
            status: "found",
            product: {
                id: row.id,
                title: row.title,
                price: row.price,
                condition: row.condition,
                category: row.categoryName
                    ? { name: row.categoryName, slug: row.categorySlug, icon: row.categoryIcon }
                    : null,
                imagesUrl: row.imagesUrl,
                description: row.description,
                specifications: normalizeSpecifications(row.specifications),
                deliveryMethods: {
                    pickup: row.deliveryMethods?.pickup === true,
                    carrier: row.deliveryMethods?.carrier === true,
                },
                isFavorite: row.isFavorite,
                isOwner,
                canManage,
                moderationStatus: row.moderationStatus,
                moderationReason: canManage ? row.moderationReason : null,
                isHidden: row.isHidden,
                publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
                author: {
                    id: row.sellerId,
                    name: row.sellerName ?? "Пользователь",
                    avatarUrl: row.sellerAvatarUrl,
                    city: row.sellerCity,
                },
            },
        };
    } catch (cause) {
        throw new ProductDetailsQueryError(cause);
    }
}

export async function getProductById(
    productId: string,
    userId?: string,
): Promise<ProductDetails | null> {
    const result = await getProductViewById(productId, userId);
    return result.status === "found" ? result.product : null;
}


interface ProductPageFilters {
    viewerId?: string;
    category?: ProductCategory;
    sellerId?: string;
    favoritedBy?: string;
    includeUnapproved?: boolean;
    status?: ProfileProductStatus;
    search?: string;
}

interface ProductPageOptions extends ProductPageFilters {
    cursor: string | null;
}

export async function getInitialProductPage(
    filters: ProductPageFilters = {},
): Promise<{ ok: true; page: ProductPage } | { ok: false }> {
    try {
        return {
            ok: true,
            page: await getProductPage({ ...filters, cursor: null }),
        };
    } catch (error) {
        if (!(error instanceof ProductQueryError)) {
            throw error;
        }

        console.error("Failed to load initial product page", error.cause);
        return { ok: false };
    }
}

function encodeCursor(cursor: ProductCursor): string {
    return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

function isProductCursor(value: unknown): value is ProductCursor {
    if (
        typeof value !== "object" ||
        value === null ||
        !("id" in value) ||
        typeof value.id !== "string" ||
        !UUID_PATTERN.test(value.id) ||
        !("createdAt" in value) ||
        typeof value.createdAt !== "string" ||
        !CURSOR_TIMESTAMP_PATTERN.test(value.createdAt) ||
        !Number.isFinite(Date.parse(value.createdAt))
    ) {
        return false;
    }

    return true;
}

function decodeCursor(value: string): ProductCursor {
    if (value.length > 256) {
        throw new InvalidProductCursorError();
    }

    try {
        const parsed: unknown = JSON.parse(
            Buffer.from(value, "base64url").toString("utf8"),
        );

        if (!isProductCursor(parsed)) {
            throw new InvalidProductCursorError();
        }

        return {
            id: parsed.id,
            createdAt: parsed.createdAt,
        };
    } catch (error) {
        if (error instanceof InvalidProductCursorError) {
            throw error;
        }

        throw new InvalidProductCursorError();
    }
}

export async function getProductPage({
    cursor: cursorValue,
    viewerId,
    category,
    sellerId,
    favoritedBy,
    includeUnapproved = false,
    status,
    search,
}: ProductPageOptions): Promise<ProductPage> {
    const cursor = cursorValue === null ? null : decodeCursor(cursorValue);
    const sortTimestampColumn = includeUnapproved
        ? products.createdAt
        : products.publishedAt;
    const normalizedSortDate = sql<Date>`coalesce(
        ${sortTimestampColumn},
        '1970-01-01 00:00:00+00'::timestamptz
    )`;
    const cursorDate = cursor
        ? sql<Date>`(${cursor.createdAt})::timestamptz`
        : null;
    const cursorCondition =
        cursor && cursorDate
            ? or(
                  lt(normalizedSortDate, cursorDate),
                  and(
                      eq(normalizedSortDate, cursorDate),
                      lt(products.id, cursor.id),
                  ),
              )
            : undefined;
    const favoriteExpression = viewerId
        ? sql<boolean>`exists (
              select 1
              from ${favorites}
              where ${favorites.userId} = ${viewerId}
                and ${favorites.productId} = ${products.id}
          )`
        : sql<boolean>`false`;
    const moderationCondition = includeUnapproved
        ? status === "approved"
            ? and(
                  eq(products.moderationStatus, "approved"),
                  eq(products.isHidden, false),
              )
            : status === "pending"
              ? eq(products.moderationStatus, "pending")
              : status === "hidden"
                ? eq(products.isHidden, true)
                : status === "rejected"
                  ? eq(products.moderationStatus, "rejected")
                  : undefined
        : and(
              eq(products.moderationStatus, "approved"),
              eq(products.isHidden, false),
          );
    const trimmedSearch = search?.trim() ?? "";
    const escapedSearch = trimmedSearch.replace(/[\\%_]/g, "\\$&");
    const searchCondition = escapedSearch
        ? sql<boolean>`lower(${products.title}) like lower(${`%${escapedSearch}%`}) escape '\\'`
        : undefined;
    const categoryCondition =
        category === "free"
            ? eq(products.price, 0)
            : category
              ? eq(products.condition, category)
              : undefined;
    const sellerCondition = sellerId
        ? eq(products.seller, sellerId)
        : undefined;
    const favoriteOwnerCondition = favoritedBy
        ? sql<boolean>`exists (
              select 1
              from ${favorites}
              where ${favorites.userId} = ${favoritedBy}
                and ${favorites.productId} = ${products.id}
          )`
        : undefined;
    const whereCondition = and(
        moderationCondition,
        searchCondition,
        cursorCondition,
        categoryCondition,
        sellerCondition,
        favoriteOwnerCondition,
    );

    const rows = await db
        .select({
            id: products.id,
            title: products.title,
            price: products.price,
            condition: products.condition,
            imagesUrl: products.imagesUrl,
            moderationStatus: products.moderationStatus,
            isHidden: products.isHidden,
            cursorCreatedAt: sql<string>`to_char(
                ${normalizedSortDate} at time zone 'UTC',
                'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'
            )`,
            isFavorite: favoriteExpression,
        })
        .from(products)
        .where(whereCondition)
        .orderBy(desc(normalizedSortDate), desc(products.id))
        .limit(PRODUCTS_PER_PAGE + 1)
        .catch((cause: unknown) => {
            throw new ProductQueryError(cause);
        });

    const hasMore = rows.length > PRODUCTS_PER_PAGE;
    const pageRows = rows.slice(0, PRODUCTS_PER_PAGE);
    const lastRow = pageRows.at(-1);

    return {
        items: pageRows.map(
            ({
                id,
                title,
                price,
                condition,
                imagesUrl,
                isFavorite,
                moderationStatus,
                isHidden,
            }) => ({
                id,
                title,
                price,
                condition,
                imagesUrl,
                isFavorite,
                ...(includeUnapproved ? { moderationStatus, isHidden } : {}),
            }),
        ),
        hasMore,
        nextCursor:
            hasMore && lastRow
                ? encodeCursor({
                      id: lastRow.id,
                      createdAt: lastRow.cursorCreatedAt,
                  })
                : null,
    };
}
