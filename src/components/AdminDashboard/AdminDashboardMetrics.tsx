import React, { Suspense } from 'react';
import Link from 'next/link';
import UsersIcon from '../../../public/icons/users.svg';
import BoxIcon from '../../../public/icons/box.svg';
import ClipboardClockIcon from '../../../public/icons/clipboard-clock.svg';
import ShieldUserIcon from '../../../public/icons/shield-user.svg';
import DashboardMetricBody, {
    DashboardMetricBodySkeleton,
    type DashboardMetricCardId,
} from './DashboardMetricBody';
import styles from './AdminDashboard.module.scss';

interface DashboardMetricCardConfig {
    id: DashboardMetricCardId;
    title: string;
    href: string;
    icon: React.ReactNode;
    staticDescription?: string;
}

const DASHBOARD_METRIC_CARDS: DashboardMetricCardConfig[] = [
    {
        id: 'users',
        title: 'Всего пользователей',
        href: '/adminka/users',
        icon: <UsersIcon />,
    },
    {
        id: 'restrictions',
        title: 'Баны и ограничения',
        href: '/adminka/users?restriction=any',
        icon: <ShieldUserIcon />,
        staticDescription: 'Пользователей с активными ограничениями',
    },
    {
        id: 'products',
        title: 'Всего объявлений',
        href: '/adminka/products',
        icon: <BoxIcon />,
    },
    {
        id: 'moderation',
        title: 'Объявлений на модерации',
        href: '/adminka/products?status=pending',
        icon: <ClipboardClockIcon />,
        staticDescription: 'Ожидают проверки модератором',
    },
];

export default function AdminDashboardMetrics() {
    return (
        <section
            className={styles.metricsGrid}
            aria-label="Ключевые показатели системы"
        >
            {DASHBOARD_METRIC_CARDS.map((card) => (
                <Link
                    key={card.id}
                    href={card.href}
                    className={styles.card}
                    data-card-id={card.id}
                >
                    <div className={styles.top}>
                        <h2 className={styles.title}>{card.title}</h2>
                        <div className={styles.iconWrapper} aria-hidden="true">
                            {card.icon}
                        </div>
                    </div>

                    <Suspense
                        fallback={
                            <DashboardMetricBodySkeleton
                                staticDescription={card.staticDescription}
                            />
                        }
                    >
                        <DashboardMetricBody
                            cardId={card.id}
                            staticDescription={card.staticDescription}
                        />
                    </Suspense>
                </Link>
            ))}
        </section>
    );
}
