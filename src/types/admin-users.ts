export type AdminUserRole = "user" | "moderator" | "admin" | "superadmin";

export type AdminUsersRoleFilter = "all" | "user" | "admin";

export type AdminUsersSort = "newest" | "oldest" | "name_asc" | "name_desc";

export interface AdminUserGridItem {
    id: string;
    displayId?: string | number;
    name: string;
    photoUrl?: string | null;
    role: AdminUserRole;
    city?: string | null;
    productsCount: number;
    createdAt: Date | string;
}

export interface AdminUsersPage {
    items: AdminUserGridItem[];
    nextCursor: string | null;
    hasMore: boolean;
}

export const DEFAULT_ADMIN_USERS_ROLE: AdminUsersRoleFilter = "all";
export const DEFAULT_ADMIN_USERS_SORT: AdminUsersSort = "newest";
export const DEFAULT_USER_NAME = "Пользователь без имени";
export const ADMIN_USERS_SEARCH_MAX_LENGTH = 100;

export function isAdminUsersRoleFilter(
    value: string,
): value is AdminUsersRoleFilter {
    return value === "all" || value === "user" || value === "admin";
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
