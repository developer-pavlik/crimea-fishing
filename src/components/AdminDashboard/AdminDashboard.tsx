import { Suspense } from 'react';
import AdminPageHeader from '@/components/AdminPageHeader/AdminPageHeader';
import AdminDashboardMetrics from './AdminDashboardMetrics';
import AdminDashboardDynamics, {
    AdminDashboardDynamicsSkeleton,
} from './AdminDashboardDynamics';
import AdminDashboardSystemStatus, {
    AdminDashboardSystemStatusSkeleton,
} from './AdminDashboardSystemStatus';
import styles from './AdminDashboard.module.scss';

export default function AdminDashboard() {
    return (
        <div className={styles.dashboard}>
            <AdminPageHeader
                title="Обзор системы"
                description="Сводка по пользователям, объявлениям и состоянию платформы"
            />
            <AdminDashboardMetrics />
            <section
                className={styles.analyticsGrid}
                aria-label="Динамика платформы и состояние системы"
            >
                <Suspense fallback={<AdminDashboardDynamicsSkeleton />}>
                    <AdminDashboardDynamics />
                </Suspense>
                <Suspense fallback={<AdminDashboardSystemStatusSkeleton />}>
                    <AdminDashboardSystemStatus />
                </Suspense>
            </section>
        </div>
    );
}
