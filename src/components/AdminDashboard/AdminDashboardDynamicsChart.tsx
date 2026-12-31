'use client';

import { useId, useMemo, useState } from 'react';
import cn from 'clsx';
import {
    Area,
    AreaChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import type { DashboardDynamicsPoint } from '@/lib/admin-metrics';
import styles from './AdminDashboard.module.scss';

type DynamicsPeriod = 7 | 30;

interface ChartPoint extends DashboardDynamicsPoint {
    axisLabel: string;
    tooltipLabel: string;
}

interface CustomTooltipPayloadItem {
    dataKey?: string | number;
    value?: number | string;
    payload?: ChartPoint;
}

interface CustomTooltipProps {
    active?: boolean;
    payload?: CustomTooltipPayloadItem[];
}

const numberFormat = new Intl.NumberFormat('ru-RU');

const weekdayFormatter = new Intl.DateTimeFormat('ru-RU', {
    weekday: 'short',
    timeZone: 'UTC',
});

const dayMonthFormatter = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
});

function capitalize(value: string): string {
    if (!value) return value;
    return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatDateLabels(dateStr: string): {
    weekday: string;
    shortDate: string;
    tooltipLabel: string;
} {
    const date = new Date(`${dateStr}T00:00:00Z`);
    const weekday = capitalize(weekdayFormatter.format(date).replace(/\.$/, ''));
    const shortDate = dayMonthFormatter.format(date).replace(/\.$/, '');

    return {
        weekday,
        shortDate,
        tooltipLabel: `${weekday}, ${shortDate}`,
    };
}

function DynamicsTooltip({ active, payload }: CustomTooltipProps) {
    if (!active || !payload || payload.length === 0) {
        return null;
    }

    const point = payload[0]?.payload;
    if (!point) {
        return null;
    }

    return (
        <div className={styles.chartTooltip}>
            <div className={styles.chartTooltipDate}>{point.tooltipLabel}</div>
            <div className={styles.chartTooltipRow}>
                <span
                    className={cn(styles.legendDot, styles.legendDotProducts)}
                    aria-hidden="true"
                />
                <span className={styles.chartTooltipLabel}>Объявления:</span>
                <span className={styles.chartTooltipValue}>
                    {numberFormat.format(point.products)}
                </span>
            </div>
            <div className={styles.chartTooltipRow}>
                <span
                    className={cn(styles.legendDot, styles.legendDotUsers)}
                    aria-hidden="true"
                />
                <span className={styles.chartTooltipLabel}>Пользователи:</span>
                <span className={styles.chartTooltipValue}>
                    {numberFormat.format(point.users)}
                </span>
            </div>
        </div>
    );
}

export default function AdminDashboardDynamicsChart({
    data,
}: {
    data: DashboardDynamicsPoint[];
}) {
    const [period, setPeriod] = useState<DynamicsPeriod>(7);
    const idPrefix = useId().replace(/:/g, '');
    const productsGradientId = `${idPrefix}-products`;
    const usersGradientId = `${idPrefix}-users`;

    const chartData = useMemo<ChartPoint[]>(() => {
        const sliced = period === 7 ? data.slice(-7) : data;
        return sliced.map((point) => {
            const labels = formatDateLabels(point.date);
            return {
                ...point,
                axisLabel: period === 7 ? labels.weekday : labels.shortDate,
                tooltipLabel: labels.tooltipLabel,
            };
        });
    }, [data, period]);

    const yAxisMax = useMemo(() => {
        const maxVal = chartData.reduce(
            (acc, item) => Math.max(acc, item.products, item.users),
            0,
        );
        if (maxVal === 0) {
            return 4;
        }
        return Math.ceil(maxVal * 1.15);
    }, [chartData]);

    return (
        <article className={styles.panelCard}>
            <div className={styles.dynamicsHeader}>
                <div className={styles.dynamicsHeadingGroup}>
                    <h2 className={styles.panelTitle}>Динамика платформы</h2>
                    <div className={styles.legend}>
                        <span className={styles.legendItem}>
                            <span
                                className={cn(
                                    styles.legendDot,
                                    styles.legendDotProducts,
                                )}
                                aria-hidden="true"
                            />
                            Новые объявления
                        </span>
                        <span className={styles.legendItem}>
                            <span
                                className={cn(
                                    styles.legendDot,
                                    styles.legendDotUsers,
                                )}
                                aria-hidden="true"
                            />
                            Новые пользователи
                        </span>
                    </div>
                </div>

                <div
                    className={styles.periodSwitcher}
                    role="group"
                    aria-label="Период отображения графика"
                >
                    <button
                        type="button"
                        className={cn(
                            styles.periodButton,
                            period === 7 && styles.periodButtonActive,
                        )}
                        aria-pressed={period === 7}
                        onClick={() => setPeriod(7)}
                    >
                        7 дней
                    </button>
                    <button
                        type="button"
                        className={cn(
                            styles.periodButton,
                            period === 30 && styles.periodButtonActive,
                        )}
                        aria-pressed={period === 30}
                        onClick={() => setPeriod(30)}
                    >
                        30 дней
                    </button>
                </div>
            </div>

            <div className={styles.chartContainer}>
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                        data={chartData}
                        margin={{ top: 12, right: 12, left: -12, bottom: 0 }}
                    >
                        <defs>
                            <linearGradient
                                id={productsGradientId}
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                            >
                                <stop
                                    offset="0%"
                                    stopColor="#31A5D9"
                                    stopOpacity={0.22}
                                />
                                <stop
                                    offset="100%"
                                    stopColor="#31A5D9"
                                    stopOpacity={0.01}
                                />
                            </linearGradient>
                            <linearGradient
                                id={usersGradientId}
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                            >
                                <stop
                                    offset="0%"
                                    stopColor="#475569"
                                    stopOpacity={0.08}
                                />
                                <stop
                                    offset="100%"
                                    stopColor="#475569"
                                    stopOpacity={0}
                                />
                            </linearGradient>
                        </defs>

                        <CartesianGrid
                            vertical={false}
                            strokeDasharray="3 3"
                            stroke="#e2e8f0"
                        />

                        <XAxis
                            dataKey="axisLabel"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#64748b', fontSize: 12 }}
                            dy={10}
                            interval={period === 7 ? 0 : 'preserveStartEnd'}
                            minTickGap={period === 7 ? 0 : 28}
                        />

                        <YAxis
                            axisLine={false}
                            tickLine={false}
                            allowDecimals={false}
                            domain={[0, yAxisMax]}
                            tick={{ fill: '#64748b', fontSize: 12 }}
                            width={40}
                        />

                        <Tooltip
                            content={<DynamicsTooltip />}
                            cursor={{
                                stroke: '#cbd5e1',
                                strokeWidth: 1,
                                strokeDasharray: '4 4',
                            }}
                        />

                        <Area
                            type="monotone"
                            dataKey="products"
                            name="Новые объявления"
                            stroke="#31A5D9"
                            strokeWidth={2.25}
                            fill={`url(#${productsGradientId})`}
                            dot={false}
                            activeDot={{
                                r: 5,
                                fill: '#ffffff',
                                stroke: '#31A5D9',
                                strokeWidth: 2.5,
                            }}
                            isAnimationActive={false}
                        />

                        <Area
                            type="monotone"
                            dataKey="users"
                            name="Новые пользователи"
                            stroke="#475569"
                            strokeWidth={2}
                            fill={`url(#${usersGradientId})`}
                            dot={false}
                            activeDot={{
                                r: 5,
                                fill: '#ffffff',
                                stroke: '#475569',
                                strokeWidth: 2.5,
                            }}
                            isAnimationActive={false}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </article>
    );
}
