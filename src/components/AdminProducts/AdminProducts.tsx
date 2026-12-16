import { Suspense } from 'react';
import AdminProductMetrics from '@/components/AdminProductMetrics/AdminProductMetrics';
import AdminModerationSettings from '@/components/AdminModerationSettings/AdminModerationSettings';
import AdminProductsTable from '@/components/AdminProductsTable/AdminProductsTable';
import {
    getInitialAdminProductsHeader,
    getInitialAdminProductsPage,
} from '@/lib/admin-products';
import { canManageModerationSettings } from '@/types/admin-products';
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

async function AdminProductsTableLoader() {
    const result = await getInitialAdminProductsPage();

    return (
        <AdminProductsTable
            initialPage={result.ok ? result.page : null}
            initialStatusCounts={result.ok ? result.statusCounts : null}
            categories={result.ok ? result.categories : []}
        />
    );
}

export default function AdminProducts() {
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
                <AdminProductsTableLoader />
            </Suspense>
        </div>
    );
}
