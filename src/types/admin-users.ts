export type AdminUserRole = "user" | "moderator" | "admin" | "superadmin";

export type AdminUsersRoleFilter = "all" | "user" | "admin";

export type AdminUserRestrictionType =
    | "view_content"
    | "post_comments"
    | "create_products";

export type AdminUserRestrictionDuration =
    | "24h"
    | "7d"
    | "30d"
    | "permanent";

export interface AdminUserRestrictionItem {
    id: string;
    type: AdminUserRestrictionType;
    reason: string | null;
    expiresAt: string | null;
    createdAt: string;
    createdByName: string | null;
}

export interface AdminUserRestrictionsResponse {
    items: AdminUserRestrictionItem[];
    canManage: boolean;
}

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
    hasActiveRestrictions: boolean;
    createdAt: Date | string;
}

export interface AdminUsersPage {
    items: AdminUserGridItem[];
    nextCursor: string | null;
    hasMore: boolean;
}

export interface AdminCurrentActor {
    id: string;
    role: AdminUserRole;
}

export interface AdminUserRoleUpdateResponse {
    user: {
        id: string;
        role: AdminUserRole;
    };
}

export const DEFAULT_ADMIN_USERS_ROLE: AdminUsersRoleFilter = "all";
export const DEFAULT_ADMIN_USERS_RESTRICTION: AdminUsersRestrictionFilter =
    "all";
export const DEFAULT_ADMIN_USERS_SORT: AdminUsersSort = "newest";
export const DEFAULT_USER_NAME = "Пользователь без имени";
export const ADMIN_USERS_SEARCH_MAX_LENGTH = 100;
export const ADMIN_USER_RESTRICTION_REASON_MAX_LENGTH = 500;

const ADMIN_ROLE_RANK: Record<AdminUserRole, number> = {
    user: 0,
    moderator: 1,
    admin: 2,
    superadmin: 3,
};

export function isAdminUserRole(value: string): value is AdminUserRole {
    return (
        value === "user" ||
        value === "moderator" ||
        value === "admin" ||
        value === "superadmin"
    );
}

export function canViewRoleManagementTab(actorRole: AdminUserRole): boolean {
    return actorRole === "admin" || actorRole === "superadmin";
}

export function canManageUserRole(
    actorId: string,
    actorRole: AdminUserRole,
    targetId: string,
    targetRole: AdminUserRole,
): boolean {
    if (actorId === targetId || !canViewRoleManagementTab(actorRole)) {
        return false;
    }

    return ADMIN_ROLE_RANK[actorRole] > ADMIN_ROLE_RANK[targetRole];
}

export function canAssignUserRole(
    actorRole: AdminUserRole,
    nextRole: AdminUserRole,
): boolean {
    if (!canViewRoleManagementTab(actorRole)) {
        return false;
    }

    return ADMIN_ROLE_RANK[actorRole] > ADMIN_ROLE_RANK[nextRole];
}

export function canManageUserRestrictions(
    actorId: string,
    actorRole: AdminUserRole,
    targetId: string,
    targetRole: AdminUserRole,
): boolean {
    if (actorId === targetId) {
        return false;
    }

    return ADMIN_ROLE_RANK[actorRole] > ADMIN_ROLE_RANK[targetRole];
}

export function isAdminUserRestrictionDuration(
    value: string,
): value is AdminUserRestrictionDuration {
    return (
        value === "24h" ||
        value === "7d" ||
        value === "30d" ||
        value === "permanent"
    );
}

export function normalizeAdminUserRestrictionReason(
    value: string | null | undefined,
): string | null {
    const trimmed = (value ?? "").trim();
    if (trimmed.length === 0) {
        return null;
    }

    return trimmed.slice(0, ADMIN_USER_RESTRICTION_REASON_MAX_LENGTH);
}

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
