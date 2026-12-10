export type AdminUserRole = "user" | "moderator" | "admin" | "superadmin";

export type AdminUsersRoleFilter = "all" | "user" | "admin";

export type AdminUserRestrictionType =
    | "view_content"
    | "post_comments"
    | "create_products";

export type AdminUsersRestrictionFilter =
    | "all"
    | "any"
    | AdminUserRestrictionType;

export type AdminUsersSort = "newest" | "oldest" | "name_asc" | "name_desc";

export interface AdminUserGridItem {
    id: string;
    displayId?: string | number;
    name: string;
    photoUrl?: string | null;
    role: AdminUserRole;
    telegramId: string | null;
    city?: string | null;
    about: string | null;
    productsCount: number;
    createdAt: Date | string;
}

export interface AdminUsersPage {
    items: AdminUserGridItem[];
    nextCursor: string | null;
    hasMore: boolean;
}

export const DEFAULT_ADMIN_USERS_ROLE: AdminUsersRoleFilter = "all";
export const DEFAULT_ADMIN_USERS_RESTRICTION: AdminUsersRestrictionFilter =
    "all";
export const DEFAULT_ADMIN_USERS_SORT: AdminUsersSort = "newest";
export const DEFAULT_USER_NAME = "Пользователь без имени";
export const ADMIN_USERS_SEARCH_MAX_LENGTH = 100;

export function isAdminUsersRoleFilter(
    value: string,
): value is AdminUsersRoleFilter {
    return value === "all" || value === "user" || value === "admin";
}

export function isAdminUserRestrictionType(
    value: string,
): value is AdminUserRestrictionType {
    return (
        value === "view_content" ||
        value === "post_comments" ||
        value === "create_products"
    );
}

export function isAdminUsersRestrictionFilter(
    value: string,
): value is AdminUsersRestrictionFilter {
    return (
        value === "all" ||
        value === "any" ||
        isAdminUserRestrictionType(value)
    );
}

export function isAdminUsersSort(value: string): value is AdminUsersSort {
    return (
        value === "newest" ||
        value === "oldest" ||
        value === "name_asc" ||
        value === "name_desc"
    );
}

export function normalizeAdminUsersSearch(
    value: string | null | undefined,
): string {
    return (value ?? "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, ADMIN_USERS_SEARCH_MAX_LENGTH)
        .trim();
}
