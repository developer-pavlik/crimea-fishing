import cn from 'clsx';
import { getDashboardMetrics, type DashboardMetrics } from '@/lib/admin-metrics';
import { pluralizeRu } from '@/lib/pluralize';
import styles from './AdminDashboard.module.scss';

export type DashboardMetricCardId =
    | 'users'
    | 'products'
    | 'moderation'
    | 'restrictions';

const numberFormat = new Intl.NumberFormat('ru-RU');

type BadgeTone = 'positive' | 'warning' | 'danger' | 'neutral';

interface CardDisplayData {
    value: string;
    badgeText: string | null;
    badgeTone: BadgeTone;
    description: string;
}

const BADGE_TONE_CLASS: Record<BadgeTone, string> = {
    positive: styles.badgePositive,
    warning: styles.badgeWarning,
    danger: styles.badgeDanger,
    neutral: styles.badgeNeutral,
};

function getCardDisplayData(
    cardId: DashboardMetricCardId,
    metrics: DashboardMetrics | null,
    staticDescription?: string,
): CardDisplayData {
    if (!metrics) {
        return {
            value: '—',
            badgeText: null,
            badgeTone: 'neutral',
            description: staticDescription ?? 'Данные недоступны',
        };
    }

    switch (cardId) {
        case 'users':
            return {
                value: numberFormat.format(metrics.usersTotal),
                badgeText: `+${numberFormat.format(metrics.usersNewWeekly)} за неделю`,
                badgeTone: metrics.usersNewWeekly > 0 ? 'positive' : 'neutral',
                description: `Активных продавцов: ${numberFormat.format(metrics.activeSellers)}`,
            };

        case 'products':
            return {
                value: numberFormat.format(metrics.productsTotal),
                badgeText: `+${numberFormat.format(metrics.productsNewWeekly)} за неделю`,
                badgeTone: metrics.productsNewWeekly > 0 ? 'positive' : 'neutral',
                description: `Новые: ${numberFormat.format(metrics.productsNewCondition)} • Б/у: ${numberFormat.format(metrics.productsUsedCondition)}`,
            };

        case 'moderation':
            return {
                value: numberFormat.format(metrics.productsPendingModeration),
                badgeText:
                    metrics.productsPendingModeration > 0
                        ? 'Требует внимания'
                        : 'Всё проверено',
                badgeTone:
                    metrics.productsPendingModeration > 0
                        ? 'warning'
                        : 'positive',
                description:
                    staticDescription ?? 'Ожидают проверки модератором',
            };

        case 'restrictions':
            return {
                value: numberFormat.format(metrics.restrictedUsers),
                badgeText:
                    metrics.restrictedUsers > 0
                        ? pluralizeRu(metrics.restrictedUsers, [
                              'Пользователь',
                              'Пользователя',
                              'Пользователей',
                          ])
                        : 'Нет активных',
                badgeTone: metrics.restrictedUsers > 0 ? 'danger' : 'neutral',
                description:
                    staticDescription ??
                    'Пользователей с активными ограничениями',
            };
    }
}

export default async function DashboardMetricBody({
    cardId,
    staticDescription,
}: {
    cardId: DashboardMetricCardId;
    staticDescription?: string;
}) {
    const metrics = await getDashboardMetrics();
    const data = getCardDisplayData(cardId, metrics, staticDescription);

    return (
        <>
            <div className={styles.statRow}>
                <span className={styles.value}>{data.value}</span>
                {data.badgeText ? (
                    <span
                        className={cn(
                            styles.badge,
                            BADGE_TONE_CLASS[data.badgeTone],
                        )}
                    >
                        {data.badgeText}
                    </span>
                ) : null}
            </div>
            <p className={styles.description}>{data.description}</p>
        </>
    );
}

export function DashboardMetricBodySkeleton({
    staticDescription,
}: {
    staticDescription?: string;
}) {
    return (
        <>
            <div className={styles.statRow} role="status" aria-busy="true">
                <span className={styles.valueSkeleton} />
                <span className={styles.badgeSkeleton} />
                <span className={styles.srOnly}>Загрузка…</span>
            </div>
            {staticDescription ? (
                <p className={styles.description}>{staticDescription}</p>
            ) : (
                <span className={styles.descriptionSkeleton} aria-hidden="true" />
            )}
        </>
    );
}
