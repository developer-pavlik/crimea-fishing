import { getProductMetrics, type ProductMetrics } from '@/lib/admin-metrics';
import styles from '../AdminUserMetrics/AdminUserMetrics.module.scss';

const numberFormat = new Intl.NumberFormat('ru-RU');

export default async function ProductMetricValue({
    metricKey,
}: {
    metricKey: keyof ProductMetrics;
}) {
    const metrics = await getProductMetrics();

    return (
        <span className={styles.value}>
            {metrics ? numberFormat.format(metrics[metricKey]) : '—'}
        </span>
    );
}

export function ProductMetricValueSkeleton() {
    return (
        <span className={styles.valueSkeleton} role="status" aria-busy="true">
            <span className={styles.srOnly}>Загрузка…</span>
        </span>
    );
}
