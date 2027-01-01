'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Menu, MenuButton, MenuItem, MenuProvider } from '@ariakit/react';
import cn from 'clsx';
import { pluralizeRu } from '@/lib/pluralize';
import {
    DEFAULT_USER_NAME,
    type AdminUserGridItem,
    type AdminUserRole,
} from '@/types/admin-users';
import LocationIcon from '../../../../public/icons/location.svg';
import EllipsisIcon from '../../../../public/icons/ellipsis.svg';
import UserIcon from '../../../../public/icons/user.svg';
import BanIcon from '../../../../public/icons/ban.svg';
import styles from './AdminUserGrid.module.scss';

export type { AdminUserGridItem, AdminUserRole } from '@/types/admin-users';

export type AdminUserAction = 'profile' | 'changeRole' | 'restrictions';

export interface AdminUserGridProps {
    users: AdminUserGridItem[];
    hasMore?: boolean;
    isLoading?: boolean;
    isFiltering?: boolean;
    hasLoadedMore?: boolean;
    error?: string | null;
    canManageRoles?: boolean;
    onLoadMore?: () => void;
    onRetry?: () => void;
    onRowClick?: (user: AdminUserGridItem) => void;
    onAction?: (action: AdminUserAction, user: AdminUserGridItem) => void;
}

const ROLE_LABELS: Record<AdminUserRole, string> = {
    user: 'Пользователь',
    moderator: 'Модератор',
    admin: 'Администратор',
    superadmin: 'Суперадмин',
};

const SHORT_MONTHS_RU = [
    'янв',
    'фев',
    'мар',
    'апр',
    'мая',
    'июн',
    'июл',
    'авг',
    'сен',
    'окт',
    'ноя',
    'дек',
];

function formatRegistrationDate(value: Date | string): string {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '—';

    const day = date.getDate();
    const month = SHORT_MONTHS_RU[date.getMonth()];
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');

    return `${day} ${month} ${year}, ${hours}:${minutes}`;
}

function formatUserMeta(user: AdminUserGridItem): string {
    return `ID #${user.displayId ?? user.id.slice(0, 8)}`;
}

export default function AdminUserGrid({
    users,
    hasMore = false,
    isLoading = false,
    isFiltering = false,
    hasLoadedMore = false,
    error = null,
    canManageRoles = false,
    onLoadMore,
    onRetry,
    onRowClick,
    onAction,
}: AdminUserGridProps) {
    const sentinelRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const sentinel = sentinelRef.current;

        if (
            !sentinel ||
            !hasMore ||
            isLoading ||
            isFiltering ||
            error ||
            !onLoadMore
        ) {
            return;
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry?.isIntersecting) {
                    onLoadMore();
                }
            },
            { rootMargin: '200px 0px' },
        );

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [error, hasMore, isFiltering, isLoading, onLoadMore]);

    return (
        <div className={styles.gridCard}>
            <div className={styles.gridScroll}>
                <div
                    className={styles.grid}
                    role="grid"
                    aria-label="Список пользователей"
                    aria-busy={isFiltering || isLoading}
                >
                    <div className={styles.gridHeader} role="row">
                        <div className={styles.headerCell} role="columnheader">
                            Пользователь
                        </div>
                        <div className={styles.headerCell} role="columnheader">
                            Роль
                        </div>
                        <div className={styles.headerCell} role="columnheader">
                            Город
                        </div>
                        <div className={styles.headerCell} role="columnheader">
                            Товары
                        </div>
                        <div className={styles.headerCell} role="columnheader">
                            Регистрация
                        </div>
                        <div
                            className={cn(styles.headerCell, styles.headerCell_actions)}
                            role="columnheader"
                        >
                            Действия
                        </div>
                    </div>

                    <div
                        className={cn(
                            styles.gridBody,
                            isFiltering && styles.gridBody_loading,
                        )}
                        role="rowgroup"
                    >
                        {users.length === 0 && !isFiltering && !error ? (
                            <div className={styles.emptyState}>
                                Пользователи не найдены
                            </div>
                        ) : (
                            users.map((user) => {
                                const displayName =
                                    user.name.trim() || DEFAULT_USER_NAME;
                                const avatarUrl = user.photoUrl?.trim();
                                const city = user.city?.trim();
                                const productsWord = pluralizeRu(user.productsCount, [
                                    'товар',
                                    'товара',
                                    'товаров',
                                ]);

                                return (
                                    <div
                                        key={user.id}
                                        className={styles.gridRow}
                                        role="row"
                                        onClick={() => onRowClick?.(user)}
                                    >
                                        <div className={styles.userCell} role="gridcell">
                                            <div className={styles.avatar}>
                                                {avatarUrl ? (
                                                    <Image
                                                        src={avatarUrl}
                                                        alt={displayName}
                                                        width={40}
                                                        height={40}
                                                        unoptimized
                                                        className={styles.avatarImage}
                                                    />
                                                ) : (
                                                    <UserIcon className={styles.avatarFallback} />
                                                )}
                                            </div>
                                            <div className={styles.userInfo}>
                                                <span className={styles.userName}>
                                                    {displayName}
                                                </span>
                                                <div className={styles.userMetaRow}>
                                                    <span className={styles.userMeta}>
                                                        {formatUserMeta(user)}
                                                    </span>
                                                    {user.hasActiveRestrictions && (
                                                        <button
                                                            type="button"
                                                            className={styles.restrictedBadge}
                                                            aria-label={`Ограничения пользователя ${displayName}`}
                                                            onClick={(event) => {
                                                                event.stopPropagation();
                                                                onAction?.(
                                                                    'restrictions',
                                                                    user,
                                                                );
                                                            }}
                                                        >
                                                            <BanIcon
                                                                className={styles.restrictedIcon}
                                                                aria-hidden="true"
                                                            />
                                                            <span>Ограничен</span>
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className={styles.roleCell} role="gridcell">
                                            <span
                                                className={cn(
                                                    styles.roleBadge,
                                                    styles[`roleBadge_${user.role}`],
                                                )}
                                            >
                                                {ROLE_LABELS[user.role]}
                                            </span>
                                        </div>

                                        <div
                                            className={cn(
                                                styles.cityCell,
                                                !city && styles.cityCell_empty,
                                            )}
                                            role="gridcell"
                                        >
                                            {city ? (
                                                <>
                                                    <LocationIcon className={styles.cityIcon} />
                                                    <span className={styles.cityName}>{city}</span>
                                                </>
                                            ) : (
                                                <span className={styles.cityName}>Не указан</span>
                                            )}
                                        </div>

                                        <div
                                            className={cn(
                                                styles.productsCell,
                                                user.productsCount === 0 &&
                                                    styles.productsCell_empty,
                                            )}
                                            role="gridcell"
                                        >
                                            {user.productsCount > 0 ? (
                                                <Link
                                                    href={`/adminka/products?seller=${encodeURIComponent(user.id)}`}
                                                    className={styles.productsLink}
                                                    onClick={(event) =>
                                                        event.stopPropagation()
                                                    }
                                                    aria-label={`Товары пользователя ${displayName}: ${user.productsCount} ${productsWord}`}
                                                >
                                                    {user.productsCount} {productsWord}
                                                </Link>
                                            ) : (
                                                <>
                                                    {user.productsCount} {productsWord}
                                                </>
                                            )}
                                        </div>

                                        <div className={styles.dateCell} role="gridcell">
                                            {formatRegistrationDate(user.createdAt)}
                                        </div>

                                        <div
                                            className={styles.actionsCell}
                                            role="gridcell"
                                            onClick={(event) =>
                                                event.stopPropagation()
                                            }
                                        >
                                            <MenuProvider placement="bottom-end">
                                                <MenuButton
                                                    className={styles.actionButton}
                                                    aria-label={`Действия для ${displayName}`}
                                                >
                                                    <EllipsisIcon className={styles.actionIcon} />
                                                </MenuButton>
                                                <Menu gutter={6} portal className={styles.menu}>
                                                    <MenuItem
                                                        className={styles.menuItem}
                                                        onClick={() => onAction?.('profile', user)}
                                                    >
                                                        Открыть профиль
                                                    </MenuItem>
                                                    {canManageRoles && (
                                                        <MenuItem
                                                            className={styles.menuItem}
                                                            onClick={() => onAction?.('changeRole', user)}
                                                        >
                                                            Изменить роль
                                                        </MenuItem>
                                                    )}
                                                    <MenuItem
                                                        className={cn(
                                                            styles.menuItem,
                                                            styles.menuItem_danger,
                                                        )}
                                                        onClick={() => onAction?.('restrictions', user)}
                                                    >
                                                        Ограничения доступа
                                                    </MenuItem>
                                                </Menu>
                                            </MenuProvider>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>

            {error ? (
                <div className={styles.loadState} role="alert">
                    <span>{error}</span>
                    {onRetry ? (
                        <button
                            type="button"
                            className={styles.retryButton}
                            onClick={onRetry}
                        >
                            Повторить
                        </button>
                    ) : null}
                </div>
            ) : isLoading || isFiltering ? (
                <div className={styles.loadState} role="status" aria-live="polite">
                    Загружаем пользователей…
                </div>
            ) : hasMore ? (
                <div
                    ref={sentinelRef}
                    className={styles.loadSentinel}
                    aria-hidden="true"
                />
            ) : hasLoadedMore && users.length > 0 ? (
                <div className={styles.loadState} role="status">
                    Показаны все пользователи
                </div>
            ) : null}
        </div>
    );
}
