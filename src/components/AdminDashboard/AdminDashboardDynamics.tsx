import { getDashboardDynamics } from '@/lib/admin-metrics';
import AdminDashboardDynamicsChart from './AdminDashboardDynamicsChart';
import styles from './AdminDashboard.module.scss';

export default async function AdminDashboardDynamics() {
    const data = await getDashboardDynamics();

    if (!data) {
        return (
            <article className={styles.panelCard}>
                <h2 className={styles.panelTitle}>Динамика платформы</h2>
                <p className={styles.panelEmpty}>
                    Не удалось загрузить данные о динамике платформы.
                </p>
            </article>
        );
    }

    return <AdminDashboardDynamicsChart data={data} />;
}

export function AdminDashboardDynamicsSkeleton() {
    return (
        <article
            className={styles.panelCard}
            role="status"
            aria-busy="true"
            aria-label="Загрузка динамики платформы"
        >
            <div className={styles.dynamicsHeader}>
                <div className={styles.dynamicsHeadingGroup}>
                    <h2 className={styles.panelTitle}>Динамика платформы</h2>
                    <span
                        className={styles.legendSkeleton}
                        aria-hidden="true"
                    />
                </div>
                <span
                    className={styles.switcherSkeleton}
                    aria-hidden="true"
                />
            </div>
            <div className={styles.chartSkeleton} aria-hidden="true" />
            <span className={styles.srOnly}>Загрузка…</span>
        </article>
    );
}
