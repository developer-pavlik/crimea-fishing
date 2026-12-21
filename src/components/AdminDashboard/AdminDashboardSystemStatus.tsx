import cn from 'clsx';
import { getDashboardSystemStatus } from '@/lib/admin-metrics';
import styles from './AdminDashboard.module.scss';

const numberFormat = new Intl.NumberFormat('ru-RU');

interface ModerationRowItem {
    id: string;
    label: string;
    enabled: boolean;
}

interface DistributionItem {
    id: 'approved' | 'pending' | 'rejected';
    label: string;
    count: number;
    dotClassName: string;
    segmentClassName: string;
}

export default async function AdminDashboardSystemStatus() {
    const status = await getDashboardSystemStatus();

    if (!status) {
        return (
            <article className={styles.panelCard}>
                <h2 className={styles.panelTitle}>Состояние системы</h2>
                <p className={styles.panelEmpty}>
                    Не удалось загрузить состояние системы.
                </p>
            </article>
        );
    }

    const moderationRows: ModerationRowItem[] = [
        {
            id: 'premoderation',
            label: 'Премодерация новых товаров',
            enabled: status.moderation.productModerationEnabled,
        },
        {
            id: 'remoderate',
            label: 'Повторная проверка при правке',
            enabled:
                status.moderation.productModerationEnabled &&
                status.moderation.remoderateOnEdit,
        },
    ];

    const distributionItems: DistributionItem[] = [
        {
            id: 'approved',
            label: 'Одобрено',
            count: status.distribution.approved,
            dotClassName: styles.statusDotApproved,
            segmentClassName: styles.distributionSegmentApproved,
        },
        {
            id: 'pending',
            label: 'На проверке',
            count: status.distribution.pending,
            dotClassName: styles.statusDotPending,
            segmentClassName: styles.distributionSegmentPending,
        },
        {
            id: 'rejected',
            label: 'Отклонено',
            count: status.distribution.rejected,
            dotClassName: styles.statusDotRejected,
            segmentClassName: styles.distributionSegmentRejected,
        },
    ];

    const totalProducts =
        status.distribution.approved +
        status.distribution.pending +
        status.distribution.rejected;

    const visibleSegments = distributionItems.filter((item) => item.count > 0);

    return (
        <article className={styles.panelCard}>
            <h2 className={styles.panelTitle}>Состояние системы</h2>

            <div className={styles.systemSections}>
                <section className={styles.systemSection}>
                    <h3 className={styles.sectionLabel}>Модерация объявлений</h3>
                    <div className={styles.moderationBox}>
                        {moderationRows.map((row) => (
                            <div key={row.id} className={styles.moderationRow}>
                                <span className={styles.moderationName}>
                                    <span
                                        className={cn(
                                            styles.statusDot,
                                            row.enabled
                                                ? styles.statusDotOn
                                                : styles.statusDotOff,
                                        )}
                                        aria-hidden="true"
                                    />
                                    <span>{row.label}</span>
                                </span>
                                <span
                                    className={cn(
                                        styles.moderationState,
                                        row.enabled
                                            ? styles.moderationStateOn
                                            : styles.moderationStateOff,
                                    )}
                                >
                                    {row.enabled ? 'Вкл' : 'Выкл'}
                                </span>
                            </div>
                        ))}
                    </div>
                </section>

                <section className={styles.systemSection}>
                    <h3 className={styles.sectionLabel}>
                        Распределение объявлений
                    </h3>

                    <div
                        className={styles.distributionBar}
                        role="img"
                        aria-label={`Одобрено: ${status.distribution.approved}, на проверке: ${status.distribution.pending}, отклонено: ${status.distribution.rejected}`}
                    >
                        {totalProducts === 0 ? (
                            <span className={styles.distributionBarEmpty} />
                        ) : (
                            visibleSegments.map((segment) => (
                                <span
                                    key={segment.id}
                                    className={cn(
                                        styles.distributionSegment,
                                        segment.segmentClassName,
                                    )}
                                    style={{ flexGrow: segment.count }}
                                />
                            ))
                        )}
                    </div>

                    <div className={styles.distributionStats}>
                        {distributionItems.map((item) => (
                            <div
                                key={item.id}
                                className={styles.distributionStatItem}
                            >
                                <span className={styles.distributionStatLabel}>
                                    <span
                                        className={cn(
                                            styles.statusDot,
                                            item.dotClassName,
                                        )}
                                        aria-hidden="true"
                                    />
                                    <span>{item.label}</span>
                                </span>
                                <span className={styles.distributionStatValue}>
                                    {numberFormat.format(item.count)}
                                </span>
                            </div>
                        ))}
                    </div>
                </section>
            </div>
        </article>
    );
}

export function AdminDashboardSystemStatusSkeleton() {
    return (
        <article
            className={styles.panelCard}
            role="status"
            aria-busy="true"
            aria-label="Загрузка состояния системы"
        >
            <h2 className={styles.panelTitle}>Состояние системы</h2>

            <div className={styles.systemSections} aria-hidden="true">
                <div className={styles.systemSection}>
                    <span className={styles.sectionLabelSkeleton} />
                    <div className={styles.moderationBoxSkeleton} />
                </div>

                <div className={styles.systemSection}>
                    <span className={styles.sectionLabelSkeleton} />
                    <span className={styles.distributionBarSkeleton} />
                    <div className={styles.distributionStats}>
                        <span className={styles.distributionStatSkeleton} />
                        <span className={styles.distributionStatSkeleton} />
                        <span className={styles.distributionStatSkeleton} />
                    </div>
                </div>
            </div>

            <span className={styles.srOnly}>Загрузка…</span>
        </article>
    );
}
