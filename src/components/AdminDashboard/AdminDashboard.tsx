import { Suspense } from 'react';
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
            <div>
                <h1 className="adminPanel__title">Обзор системы</h1>
                <p className="adminPanel__description">
                    Сводка по пользователям, объявлениям и состоянию платформы
                </p>
            </div>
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
