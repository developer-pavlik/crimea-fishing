import { Suspense } from 'react';
import AdminProductMetrics from '@/components/AdminProductMetrics/AdminProductMetrics';
import AdminModerationSettings from '@/components/AdminModerationSettings/AdminModerationSettings';
import AdminProductsTable from '@/components/AdminProductsTable/AdminProductsTable';
import {
    getInitialAdminProductsHeader,
    getInitialAdminProductsPage,
    isValidAdminProductsSellerFilter,
} from '@/lib/admin-products';
import {
    canManageModerationSettings,
    DEFAULT_ADMIN_PRODUCTS_SELLER,
    DEFAULT_ADMIN_PRODUCTS_STATUS,
    DEFAULT_ADMIN_PRODUCTS_VISIBILITY,
    isAdminProductsStatusFilter,
    isAdminProductsVisibilityFilter,
} from '@/types/admin-products';
import styles from './AdminProducts.module.scss';

async function AdminModerationSettingsLoader() {
    const result = await getInitialAdminProductsHeader();

    if (!result.ok || !canManageModerationSettings(result.actor.role)) {
        return null;
    }

    return (
        <AdminModerationSettings initialSettings={result.moderationSettings} />
    );
}

interface AdminProductsProps {
    searchParams?: Promise<{
        seller?: string | string[];
        status?: string | string[];
        visibility?: string | string[];
    }>;
}

async function AdminProductsTableLoader({
    searchParams,
}: AdminProductsProps) {
    const resolvedSearchParams = searchParams ? await searchParams : undefined;
    const rawSeller = resolvedSearchParams?.seller;
    const initialSeller =
        typeof rawSeller === 'string' &&
        isValidAdminProductsSellerFilter(rawSeller)
            ? rawSeller
            : DEFAULT_ADMIN_PRODUCTS_SELLER;

    const rawStatus = resolvedSearchParams?.status;
    const initialStatus =
        typeof rawStatus === 'string' && isAdminProductsStatusFilter(rawStatus)
            ? rawStatus
            : DEFAULT_ADMIN_PRODUCTS_STATUS;

    const rawVisibility = resolvedSearchParams?.visibility;
    const initialVisibility =
        typeof rawVisibility === 'string' &&
        isAdminProductsVisibilityFilter(rawVisibility)
            ? rawVisibility
            : DEFAULT_ADMIN_PRODUCTS_VISIBILITY;

    const result = await getInitialAdminProductsPage({
        seller: initialSeller,
        status: initialStatus,
        visibility: initialVisibility,
    });

    return (
        <AdminProductsTable
            key={`${initialSeller}:${initialStatus}:${initialVisibility}`}
            initialPage={result.ok ? result.page : null}
            initialStatusCounts={result.ok ? result.statusCounts : null}
            categories={result.ok ? result.categories : []}
            initialStatus={initialStatus}
            initialVisibility={initialVisibility}
            initialSeller={initialSeller}
            initialSelectedSeller={result.ok ? result.selectedSeller : null}
        />
    );
}

export default function AdminProducts({ searchParams }: AdminProductsProps) {
    return (
        <div className={styles.products}>
            <div className={styles.header}>
                <div>
                    <h1 className="adminPanel__title">Продукты</h1>
                    <p className="adminPanel__description">
                        Управление объявлениями, каталогом и модерацией
                    </p>
                </div>
                <Suspense fallback={null}>
                    <AdminModerationSettingsLoader />
                </Suspense>
            </div>
            <AdminProductMetrics />
            <Suspense
                fallback={
                    <AdminProductsTable
                        initialPage={{ items: [], nextCursor: null, hasMore: false }}
                        isInitialLoading
                    />
                }
            >
                <AdminProductsTableLoader searchParams={searchParams} />
            </Suspense>
        </div>
    );
}
