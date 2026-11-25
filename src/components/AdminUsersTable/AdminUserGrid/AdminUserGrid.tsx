'use client';

import Image from 'next/image';
import { Menu, MenuButton, MenuItem, MenuProvider } from '@ariakit/react';
import cn from 'clsx';
import { pluralizeRu } from '@/lib/pluralize';
import LocationIcon from '../../../../public/icons/location.svg';
import EllipsisIcon from '../../../../public/icons/ellipsis.svg';
import UserIcon from '../../../../public/icons/user.svg';
import styles from './AdminUserGrid.module.scss';

export type AdminUserRole = 'user' | 'moderator' | 'admin' | 'superadmin';

export interface AdminUserGridItem {
    id: string;
    displayId?: string | number;
    name: string;
    photoUrl?: string | null;
    role: AdminUserRole;
    city?: string | null;
    productsCount: number;
    createdAt: Date | string;
}

export type AdminUserAction = 'profile' | 'changeRole' | 'block';

export interface AdminUserGridProps {
    users?: AdminUserGridItem[];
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
    return `ID #${user.displayId ?? user.id.slice(0, 6)}`;
}

const DEFAULT_USERS: AdminUserGridItem[] = [
    {
        id: '84920',
        displayId: 84920,
        name: 'Максим Воронов',
        photoUrl: null,
        role: 'user',
        city: 'Москва',
        productsCount: 12,
        createdAt: '2026-11-24T12:40:00',
    },
    {
        id: '84919',
        displayId: 84919,
        name: 'Елена Соколова',
        photoUrl: null,
        role: 'moderator',
        city: 'Санкт-Петербург',
        productsCount: 3,
        createdAt: '2026-11-24T11:15:00',
    },
    {
        id: '84890',
        displayId: 84890,
        name: 'Артем Смирнов',
        photoUrl: null,
        role: 'admin',
        city: null,
        productsCount: 0,
        createdAt: '2026-11-23T18:02:00',
    },
    {
        id: '84850',
        displayId: 84850,
        name: 'Дмитрий Волков',
        photoUrl: null,
        role: 'superadmin',
        city: 'Екатеринбург',
        productsCount: 5,
        createdAt: '2026-11-22T09:30:00',
    },
];

export default function AdminUserGrid({
    users = DEFAULT_USERS,
    onAction,
}: AdminUserGridProps) {
    return (
        <div className={styles.gridCard}>
            <div className={styles.gridScroll}>
                <div className={styles.grid} role="grid" aria-label="Список пользователей">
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

                    <div className={styles.gridBody} role="rowgroup">
                        {users.length === 0 ? (
                            <div className={styles.emptyState}>Пользователи не найдены</div>
                        ) : (
                            users.map((user) => {
                                const avatarUrl = user.photoUrl?.trim();
                                const city = user.city?.trim();
                                const productsWord = pluralizeRu(user.productsCount, [
                                    'товар',
                                    'товара',
                                    'товаров',
                                ]);

                                return (
                                    <div key={user.id} className={styles.gridRow} role="row">
                                        <div className={styles.userCell} role="gridcell">
                                            <div className={styles.avatar}>
                                                {avatarUrl ? (
                                                    <Image
                                                        src={avatarUrl}
                                                        alt={user.name}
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
                                                <span className={styles.userName}>{user.name}</span>
                                                <span className={styles.userMeta}>
                                                    {formatUserMeta(user)}
                                                </span>
                                            </div>
                                        </div>

                                        <div role="gridcell">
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
                                            {user.productsCount} {productsWord}
                                        </div>

                                        <div className={styles.dateCell} role="gridcell">
                                            {formatRegistrationDate(user.createdAt)}
                                        </div>

                                        <div className={styles.actionsCell} role="gridcell">
                                            <MenuProvider placement="bottom-end">
                                                <MenuButton
                                                    className={styles.actionButton}
                                                    aria-label={`Действия для ${user.name}`}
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
                                                    <MenuItem
                                                        className={styles.menuItem}
                                                        onClick={() => onAction?.('changeRole', user)}
                                                    >
                                                        Изменить роль
                                                    </MenuItem>
                                                    <MenuItem
                                                        className={cn(
                                                            styles.menuItem,
                                                            styles.menuItem_danger,
                                                        )}
                                                        onClick={() => onAction?.('block', user)}
                                                    >
                                                        Заблокировать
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
        </div>
    );
}
