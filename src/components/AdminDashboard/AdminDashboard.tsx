import AdminDashboardMetrics from './AdminDashboardMetrics';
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
        </div>
    );
}
