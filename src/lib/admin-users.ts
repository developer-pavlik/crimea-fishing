import "server-only";

import { unstable_rethrow } from "next/navigation";
import {
    and,
    eq,
    exists,
    gt,
    inArray,
    isNull,
    or,
    sql,
    type SQL,
} from "drizzle-orm";
import { db } from "@/db";
import { products, sessions, userRestrictions, users } from "@/db/schema";
import { getAdminActor } from "@/lib/admin-user-restrictions";
import { getAccessSession } from "@/lib/auth";
import { CURSOR_TIMESTAMP_PATTERN, UUID_PATTERN } from "@/lib/products";
import {
    DEFAULT_ADMIN_USERS_RESTRICTION,
    DEFAULT_ADMIN_USERS_ROLE,
    DEFAULT_ADMIN_USERS_SORT,
    DEFAULT_USER_NAME,
    isAdminUsersRestrictionFilter,
    normalizeAdminUsersSearch,
    type AdminCurrentActor,
    type AdminUserRole,
    type AdminUsersPage,
    type AdminUsersRestrictionFilter,
    type AdminUsersRoleFilter,
    type AdminUsersSort,
} from "@/types/admin-users";

export const ADMIN_USERS_PER_PAGE = 20;

const ADMIN_ACCESS_ROLES: AdminUserRole[] = [
    "moderator",
    "admin",
    "superadmin",
];
const TEAM_ROLES: AdminUserRole[] = ["moderator", "admin", "superadmin"];
const DEFAULT_USER_NAME_LOWER = DEFAULT_USER_NAME.toLowerCase();

export type AdminUsersAccessStatus = "ok" | "unauthorized" | "forbidden";

export class InvalidAdminUsersCursorError extends Error {
    constructor() {
        super("Некорректный курсор списка пользователей.");
        this.name = "InvalidAdminUsersCursorError";
    }
}

export class AdminUsersQueryError extends Error {
    constructor(readonly cause: unknown) {
        super("Не удалось выполнить запрос списка пользователей.");
        this.name = "AdminUsersQueryError";
    }
}

interface AdminUsersCursor {
    sort: AdminUsersSort;
    id: string;
    createdAt?: string;
    name?: string;
}

function encodeCursor(cursor: AdminUsersCursor): string {
    return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

function decodeCursor(
    value: string,
    sort: AdminUsersSort,
): AdminUsersCursor {
    if (value.length > 512) {
        throw new InvalidAdminUsersCursorError();
    }

    let parsed: unknown;

    try {
        parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    } catch {
        throw new InvalidAdminUsersCursorError();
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
        throw new InvalidAdminUsersCursorError();
    }

    const { id } = parsed;

    if (sort === "newest" || sort === "oldest") {
        if (
            !("createdAt" in parsed) ||
            typeof parsed.createdAt !== "string" ||
            !CURSOR_TIMESTAMP_PATTERN.test(parsed.createdAt) ||
            !Number.isFinite(Date.parse(parsed.createdAt))
        ) {
            throw new InvalidAdminUsersCursorError();
        }

        return { sort, id, createdAt: parsed.createdAt };
    }

    if (
        !("name" in parsed) ||
        typeof parsed.name !== "string" ||
        parsed.name.length === 0 ||
        parsed.name.length > 128
    ) {
        throw new InvalidAdminUsersCursorError();
    }

    return { sort, id, name: parsed.name };
}

function escapeLike(value: string): string {
    return value.replace(/[\\%_]/g, "\\$&");
}

/**
 * Проверяет access-токен, активную DB-сессию и роль (moderator, admin или superadmin).
 */
export async function checkAdminUsersAccess(): Promise<AdminUsersAccessStatus> {
    const claims = await getAccessSession();

    if (!claims) {
        return "unauthorized";
    }

    const [row] = await db
        .select({ role: users.role })
        .from(sessions)
        .innerJoin(users, eq(users.id, sessions.userId))
        .where(
            and(
                eq(sessions.id, claims.sessionId),
                eq(sessions.userId, claims.userId),
                gt(sessions.expiresAt, new Date()),
            ),
        )
        .limit(1);

    if (!row) {
        return "unauthorized";
    }

    return ADMIN_ACCESS_ROLES.includes(row.role) ? "ok" : "forbidden";
}

export interface AdminUsersPageOptions {
    cursor?: string | null;
    search?: string;
    role?: AdminUsersRoleFilter;
    restriction?: AdminUsersRestrictionFilter;
    sort?: AdminUsersSort;
}

export async function getAdminUsersPage({
    cursor: cursorValue = null,
    search: rawSearch = "",
    role = DEFAULT_ADMIN_USERS_ROLE,
    restriction = DEFAULT_ADMIN_USERS_RESTRICTION,
    sort = DEFAULT_ADMIN_USERS_SORT,
}: AdminUsersPageOptions = {}): Promise<AdminUsersPage> {
    const cursor =
        cursorValue === null ? null : decodeCursor(cursorValue, sort);
    const search = normalizeAdminUsersSearch(rawSearch);

    const normalizedCreatedAt = sql<Date>`coalesce(
        ${users.createdAt},
        '1970-01-01 00:00:00+00'::timestamptz
    )`;
    const displayNameExpr = sql<string>`coalesce(
        nullif(lower(btrim(${users.username})), ''),
        ${DEFAULT_USER_NAME_LOWER}
    )`;

    let roleCondition: SQL | undefined;
    if (role === "user") {
        roleCondition = eq(users.role, "user");
    } else if (role === "admin") {
        roleCondition = inArray(users.role, TEAM_ROLES);
    }

    const hasActiveRestrictionsExpr = exists(
        db
            .select({ one: sql`1` })
            .from(userRestrictions)
            .where(
                and(
                    eq(userRestrictions.userId, users.id),
                    isNull(userRestrictions.revokedAt),
                    or(
                        isNull(userRestrictions.expiresAt),
                        gt(userRestrictions.expiresAt, sql`now()`),
                    ),
                ),
            ),
    );

    let restrictionCondition: SQL | undefined;
    if (restriction === "any") {
        restrictionCondition = hasActiveRestrictionsExpr;
    } else if (restriction !== "all") {
        restrictionCondition = exists(
            db
                .select({ one: sql`1` })
                .from(userRestrictions)
                .where(
                    and(
                        eq(userRestrictions.userId, users.id),
                        isNull(userRestrictions.revokedAt),
                        or(
                            isNull(userRestrictions.expiresAt),
                            gt(userRestrictions.expiresAt, sql`now()`),
                        ),
                        eq(userRestrictions.type, restriction),
                    ),
                ),
        );
    }

    let searchCondition: SQL | undefined;
    if (search.length > 0) {
        const pattern = `%${escapeLike(search)}%`;
        searchCondition = sql`(
            coalesce(${users.username}, '') ilike ${pattern}
            OR coalesce(${users.city}, '') ilike ${pattern}
            OR ${users.id}::text ilike ${pattern}
            OR coalesce(${users.telegramId}::text, '') ilike ${pattern}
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
            ascending ? sql`${users.id} asc` : sql`${users.id} desc`,
        ];

        if (cursor?.createdAt) {
            const cursorDate = sql`(${cursor.createdAt})::timestamptz`;
            cursorCondition = ascending
                ? sql`(
                    ${normalizedCreatedAt} > ${cursorDate}
                    OR (${normalizedCreatedAt} = ${cursorDate} AND ${users.id} > ${cursor.id})
                )`
                : sql`(
                    ${normalizedCreatedAt} < ${cursorDate}
                    OR (${normalizedCreatedAt} = ${cursorDate} AND ${users.id} < ${cursor.id})
                )`;
        }
    } else {
        const ascending = sort === "name_asc";
        orderBy = [
            ascending
                ? sql`${displayNameExpr} asc`
                : sql`${displayNameExpr} desc`,
            ascending ? sql`${users.id} asc` : sql`${users.id} desc`,
        ];

        if (cursor?.name !== undefined) {
            cursorCondition = ascending
                ? sql`(
                    ${displayNameExpr} > ${cursor.name}
                    OR (${displayNameExpr} = ${cursor.name} AND ${users.id} > ${cursor.id})
                )`
                : sql`(
                    ${displayNameExpr} < ${cursor.name}
                    OR (${displayNameExpr} = ${cursor.name} AND ${users.id} < ${cursor.id})
                )`;
        }
    }

    const productCounts = db
        .select({
            seller: products.seller,
            count: sql<number>`count(*)::int`.as("products_count"),
        })
        .from(products)
        .groupBy(products.seller)
        .as("product_counts");

    try {
        const rows = await db
            .select({
                id: users.id,
                telegramId: users.telegramId,
                username: users.username,
                photoUrl: users.photoUrl,
                role: users.role,
                city: users.city,
                about: users.about,
                createdAt: users.createdAt,
                productsCount: sql<number>`coalesce(${productCounts.count}, 0)::int`,
                hasActiveRestrictions: sql<boolean>`${hasActiveRestrictionsExpr}`,
                cursorCreatedAt: sql<string>`to_char(
                    ${normalizedCreatedAt} at time zone 'UTC',
                    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'
                )`,
                cursorName: displayNameExpr,
            })
            .from(users)
            .leftJoin(productCounts, eq(productCounts.seller, users.id))
            .where(
                and(
                    roleCondition,
                    restrictionCondition,
                    searchCondition,
                    cursorCondition,
                ),
            )
            .orderBy(...orderBy)
            .limit(ADMIN_USERS_PER_PAGE + 1);

        const hasMore = rows.length > ADMIN_USERS_PER_PAGE;
        const pageRows = rows.slice(0, ADMIN_USERS_PER_PAGE);
        const lastRow = pageRows.at(-1);

        return {
            items: pageRows.map((row) => ({
                id: row.id,
                displayId: row.telegramId
                    ? row.telegramId.toString()
                    : row.id.slice(0, 8),
                name: row.username?.trim() || DEFAULT_USER_NAME,
                photoUrl: row.photoUrl,
                role: row.role,
                telegramId: row.telegramId ? row.telegramId.toString() : null,
                city: row.city,
                about: row.about,
                productsCount: row.productsCount,
                hasActiveRestrictions: Boolean(row.hasActiveRestrictions),
                createdAt: (row.createdAt ?? new Date(0)).toISOString(),
            })),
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
                                    name: lastRow.cursorName,
                                },
                      )
                    : null,
        };
    } catch (error) {
        throw new AdminUsersQueryError(error);
    }
}

export async function getInitialAdminUsersPage(options?: {
    restriction?: AdminUsersRestrictionFilter;
}): Promise<
    { ok: true; page: AdminUsersPage; actor: AdminCurrentActor } | { ok: false }
> {
    try {
        const actorResult = await getAdminActor();
        if (actorResult.status !== "ok") {
            return { ok: false };
        }

        const restriction =
            options?.restriction &&
            isAdminUsersRestrictionFilter(options.restriction)
                ? options.restriction
                : DEFAULT_ADMIN_USERS_RESTRICTION;

        return {
            ok: true,
            page: await getAdminUsersPage({ cursor: null, restriction }),
            actor: {
                id: actorResult.actor.id,
                role: actorResult.actor.role,
            },
        };
    } catch (error) {
        unstable_rethrow(error);
        console.error("Failed to load initial admin users page", error);
        return { ok: false };
    }
}
