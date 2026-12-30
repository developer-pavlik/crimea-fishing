import type { AdminUserRole } from "@/types/admin-users";
import type { ProductCondition } from "@/types/product-form";
import type { ProductModerationStatus } from "@/types/product-moderation";

export type AdminProductsStatusFilter = "all" | ProductModerationStatus;
export type AdminProductsVisibilityFilter = "all" | "visible" | "hidden";
export type AdminProductsConditionFilter = "all" | ProductCondition;
export type AdminProductsSort = "newest" | "oldest" | "price_asc" | "price_desc";

export const DEFAULT_ADMIN_PRODUCTS_STATUS: AdminProductsStatusFilter = "all";
export const DEFAULT_ADMIN_PRODUCTS_VISIBILITY: AdminProductsVisibilityFilter = "all";
export const DEFAULT_ADMIN_PRODUCTS_CATEGORY = "all";
export const DEFAULT_ADMIN_PRODUCTS_SELLER = "all";
export const UNCATEGORIZED_CATEGORY_FILTER = "uncategorized";
export const DEFAULT_ADMIN_PRODUCTS_CONDITION: AdminProductsConditionFilter = "all";
export const DEFAULT_ADMIN_PRODUCTS_SORT: AdminProductsSort = "newest";
export const MAX_ADMIN_PRODUCTS_SEARCH_LENGTH = 100;
export const MAX_MODERATION_REASON_LENGTH = 1000;

export const ADMIN_PRODUCTS_STATUSES: readonly AdminProductsStatusFilter[] = [
    "all",
    "pending",
    "approved",
    "rejected",
];

export const ADMIN_PRODUCTS_VISIBILITIES: readonly AdminProductsVisibilityFilter[] = [
    "all",
    "visible",
    "hidden",
];

export const ADMIN_PRODUCTS_CONDITIONS: readonly AdminProductsConditionFilter[] = [
    "all",
    "new",
    "used",
];

export const ADMIN_PRODUCTS_SORTS: readonly AdminProductsSort[] = [
    "newest",
    "oldest",
    "price_asc",
    "price_desc",
];

export interface AdminProductStatusCounts {
    all: number;
    pending: number;
    approved: number;
    rejected: number;
}

export interface AdminProductCategoryOption {
    id: string;
    name: string;
}

export interface AdminProductSeller {
    id: string;
    name: string;
    photoUrl: string | null;
    city: string | null;
}

export interface AdminProductGridItem {
    id: string;
    title: string;
    price: number;
    condition: ProductCondition;
    imagesUrl: string[];
    description: string | null;
    specifications: Record<string, string>;
    deliveryMethods: { pickup: boolean; carrier: boolean };
    categoryId: string | null;
    categoryName: string | null;
    moderationStatus: ProductModerationStatus;
    moderationReason: string | null;
    moderatedAt: string | null;
    moderatedByName: string | null;
    isHidden: boolean;
    hiddenAt: string | null;
    publishedAt: string | null;
    createdAt: string;
    seller: AdminProductSeller;
}

export interface AdminProductsPage {
    items: AdminProductGridItem[];
    nextCursor: string | null;
    hasMore: boolean;
    statusCounts?: AdminProductStatusCounts;
}

export interface AdminModerationSettingsData {
    productModerationEnabled: boolean;
    remoderateOnEdit: boolean;
}

export function isAdminProductsStatusFilter(
    value: string,
): value is AdminProductsStatusFilter {
    return (ADMIN_PRODUCTS_STATUSES as readonly string[]).includes(value);
}

export function isAdminProductsVisibilityFilter(
    value: string,
): value is AdminProductsVisibilityFilter {
    return (ADMIN_PRODUCTS_VISIBILITIES as readonly string[]).includes(value);
}

export function isAdminProductsConditionFilter(
    value: string,
): value is AdminProductsConditionFilter {
    return (ADMIN_PRODUCTS_CONDITIONS as readonly string[]).includes(value);
}

export function isAdminProductsSort(value: string): value is AdminProductsSort {
    return (ADMIN_PRODUCTS_SORTS as readonly string[]).includes(value);
}

export function normalizeAdminProductsSearch(
    value: string | null | undefined,
): string {
    if (!value) {
        return "";
    }

    return value.trim().slice(0, MAX_ADMIN_PRODUCTS_SEARCH_LENGTH);
}

export function canManageModerationSettings(role: AdminUserRole): boolean {
    return role === "admin" || role === "superadmin";
}
