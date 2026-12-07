'use client';

import { useState } from 'react';
import TextInput from '@/components/ui/TextInput/TextInput';
import Select, { type SelectClassNames, type SelectOption } from '@/components/ui/Select/Select';
import { Button } from '@/components/ui/Button/Button';
import {
    DEFAULT_ADMIN_USERS_RESTRICTION,
    type AdminUsersRestrictionFilter,
} from '@/types/admin-users';
import SearchIcon from '../../../../public/icons/search.svg';
import ResetIcon from '../../../../public/icons/reset.svg';
import styles from './AdminUsersFilters.module.scss';

export interface AdminUsersFiltersProps {
    search?: string;
    restriction?: string;
    role?: string;
    sort?: string;
    onSearchChange?: (value: string) => void;
    onRestrictionChange?: (value: string) => void;
    onRoleChange?: (value: string) => void;
    onSortChange?: (value: string) => void;
    onReset?: () => void;
}

export const RESTRICTION_OPTIONS: SelectOption<AdminUsersRestrictionFilter>[] = [
    { value: 'all', label: 'Без ограничений' },
    { value: 'any', label: 'Любые ограничения' },
    { value: 'view_content', label: 'Запрет просмотра' },
    { value: 'post_comments', label: 'Запрет комментариев' },
    { value: 'create_products', label: 'Запрет создания товаров' },
];

export const ROLE_OPTIONS: SelectOption[] = [
    { value: 'all', label: 'Все роли' },
    { value: 'user', label: 'Пользователи' },
    { value: 'admin', label: 'Команда' },
];

export const SORT_OPTIONS: SelectOption[] = [
    { value: 'newest', label: 'Сначала новые' },
    { value: 'oldest', label: 'Сначала старые' },
    { value: 'name_asc', label: 'По имени (А-Я)' },
    { value: 'name_desc', label: 'По имени (Я-А)' },
];

const selectClassNames: SelectClassNames = {
    field: styles.selectField,
    select: styles.select,
    popover: styles.popover,
    item: styles.item,
};

export default function AdminUsersFilters({
    search: controlledSearch,
    restriction: controlledRestriction,
    role: controlledRole,
    sort: controlledSort,
    onSearchChange,
    onRestrictionChange,
    onRoleChange,
    onSortChange,
    onReset,
}: AdminUsersFiltersProps) {
    const [internalSearch, setInternalSearch] = useState('');
    const [internalRestriction, setInternalRestriction] = useState<string>(
        DEFAULT_ADMIN_USERS_RESTRICTION,
    );
    const [internalRole, setInternalRole] = useState('all');
    const [internalSort, setInternalSort] = useState('newest');

    const search = controlledSearch !== undefined ? controlledSearch : internalSearch;
    const restriction =
        controlledRestriction !== undefined
            ? controlledRestriction
            : internalRestriction;
    const role = controlledRole !== undefined ? controlledRole : internalRole;
    const sort = controlledSort !== undefined ? controlledSort : internalSort;

    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        if (controlledSearch === undefined) setInternalSearch(val);
        onSearchChange?.(val);
    };

    const handleRestrictionChange = (val: string) => {
        if (controlledRestriction === undefined) setInternalRestriction(val);
        onRestrictionChange?.(val);
    };

    const handleRoleChange = (val: string) => {
        if (controlledRole === undefined) setInternalRole(val);
        onRoleChange?.(val);
    };

    const handleSortChange = (val: string) => {
        if (controlledSort === undefined) setInternalSort(val);
        onSortChange?.(val);
    };

    const handleReset = () => {
        if (controlledSearch === undefined) setInternalSearch('');
        if (controlledRestriction === undefined) {
            setInternalRestriction(DEFAULT_ADMIN_USERS_RESTRICTION);
        }
        if (controlledRole === undefined) setInternalRole('all');
        if (controlledSort === undefined) setInternalSort('newest');
        onReset?.();
    };

    return (
        <div className={styles.container}>
            <div className={styles.search}>
                <SearchIcon className={styles.searchIcon} />
                <TextInput
                    type="text"
                    className={styles.searchInput}
                    placeholder="Поиск по никнейму, ID, Telegram или городу..."
                    value={search}
                    onChange={handleSearchChange}
                />
            </div>

            <div className={styles.controls}>
                <Select
                    options={RESTRICTION_OPTIONS}
                    value={restriction}
                    onChange={handleRestrictionChange}
                    classNames={selectClassNames}
                    aria-label="Фильтр по ограничениям"
                />

                <Select
                    options={ROLE_OPTIONS}
                    value={role}
                    onChange={handleRoleChange}
                    classNames={selectClassNames}
                    aria-label="Фильтр по роли"
                />

                <Select
                    options={SORT_OPTIONS}
                    value={sort}
                    onChange={handleSortChange}
                    classNames={selectClassNames}
                    aria-label="Сортировка пользователей"
                />

                <Button
                    type="button"
                    className={styles.resetButton}
                    view='secondary'
                    onClick={handleReset}
                    aria-label="Сбросить фильтры"
                >
                    <ResetIcon className={styles.resetIcon} />
                    <span>Сбросить</span>
                </Button>
            </div>
        </div>
    );
}
