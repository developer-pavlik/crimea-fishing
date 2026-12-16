import React, { Suspense } from 'react';
import BoxIcon from '../../../public/icons/box.svg';
import CalendarIcon from '../../../public/icons/calendar.svg';
import ShieldCheckIcon from '../../../public/icons/shield-check.svg';
import ResetIcon from '../../../public/icons/reset.svg';
import type { ProductMetrics } from '@/lib/admin-metrics';
import ProductMetricValue, { ProductMetricValueSkeleton } from './ProductMetricValue';
import styles from '../AdminUserMetrics/AdminUserMetrics.module.scss';

interface ProductMetricCard {
    id: string;
    key: keyof ProductMetrics;
    title: string;
    description: string;
    icon: React.ReactNode;
}

const PRODUCT_METRIC_CARDS: ProductMetricCard[] = [
    {
        id: 'total-products',
        key: 'total',
        title: 'Всего товаров',
        description: 'Все объявления в базе',
        icon: <BoxIcon />,
    },
    {
        id: 'new-weekly',
        key: 'newWeekly',
        title: 'Новые за неделю',
        description: 'Добавлены за последние 7 дней',
        icon: <CalendarIcon />,
    },
    {
        id: 'new-condition',
        key: 'newCondition',
        title: 'Новые товары',
        description: 'Объявления в состоянии «Новое»',
        icon: <ShieldCheckIcon />,
    },
    {
        id: 'used-condition',
        key: 'usedCondition',
        title: 'Б/у товары',
        description: 'Объявления в состоянии «Б/у»',
        icon: <ResetIcon />,
    },
];

export default function AdminProductMetrics() {
    return (
        <section className={styles.metricsGrid} aria-label="Метрики товаров">
            {PRODUCT_METRIC_CARDS.map((item) => (
                <div key={item.id} className={styles.card}>
                    <div className={styles.top}>
                        <h2 className={styles.title}>{item.title}</h2>
                        <div className={styles.iconWrapper}>
                            {item.icon}
                        </div>
                    </div>

                    <div className={styles.statRow}>
                        <Suspense fallback={<ProductMetricValueSkeleton />}>
                            <ProductMetricValue metricKey={item.key} />
                        </Suspense>
                    </div>

                    <p className={styles.description}>{item.description}</p>
                </div>
            ))}
        </section>
    );
}
