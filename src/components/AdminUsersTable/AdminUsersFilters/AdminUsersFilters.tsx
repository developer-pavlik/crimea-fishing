'use client';

import { useEffect, useState } from 'react';
import cn from 'clsx';
import TextInput from '@/components/ui/TextInput/TextInput';
import Select, { type SelectClassNames, type SelectOption } from '@/components/ui/Select/Select';
import { Button } from '@/components/ui/Button/Button';
import Popup from '@/components/ui/Popup/Popup';
import {
    DEFAULT_ADMIN_USERS_RESTRICTION,
    DEFAULT_ADMIN_USERS_ROLE,
    DEFAULT_ADMIN_USERS_SORT,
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

const MOBILE_BREAKPOINT_QUERY = '(max-width: 768px)';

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
    const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);

    useEffect(() => {
        if (!isMobileSheetOpen || typeof window === 'undefined') {
            return;
        }

        const mediaQuery = window.matchMedia(MOBILE_BREAKPOINT_QUERY);

        const handleViewportChange = (event: MediaQueryListEvent) => {
            if (!event.matches) {
                setIsMobileSheetOpen(false);
            }
        };

        mediaQuery.addEventListener('change', handleViewportChange);

        return () => {
            mediaQuery.removeEventListener('change', handleViewportChange);
        };
    }, [isMobileSheetOpen]);

    const search = controlledSearch !== undefined ? controlledSearch : internalSearch;
    const restriction =
        controlledRestriction !== undefined
            ? controlledRestriction
            : internalRestriction;
    const role = controlledRole !== undefined ? controlledRole : internalRole;
    const sort = controlledSort !== undefined ? controlledSort : internalSort;

    const activeFiltersCount =
        (restriction !== DEFAULT_ADMIN_USERS_RESTRICTION ? 1 : 0) +
        (role !== DEFAULT_ADMIN_USERS_ROLE ? 1 : 0) +
        (sort !== DEFAULT_ADMIN_USERS_SORT ? 1 : 0);
    const hasAnythingToReset =
        activeFiltersCount > 0 || search.trim().length > 0;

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

            <div className={styles.mobileActions}>
                <button
                    type="button"
                    className={cn(
                        styles.mobileIconButton,
                        activeFiltersCount > 0 && styles.mobileIconButton_active,
                    )}
                    onClick={() => setIsMobileSheetOpen(true)}
                    aria-label="Открыть фильтры"
                    aria-expanded={isMobileSheetOpen}
                >
                    <svg
                        className={styles.mobileFilterIcon}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        aria-hidden="true"
                    >
                        <line x1="4" y1="6" x2="20" y2="6" />
                        <line x1="7" y1="12" x2="17" y2="12" />
                        <line x1="10" y1="18" x2="14" y2="18" />
                    </svg>
                    {activeFiltersCount > 0 && (
                        <span className={styles.mobileFilterBadge}>
                            {activeFiltersCount}
                        </span>
                    )}
                </button>

                <button
                    type="button"
                    className={cn(
                        styles.mobileIconButton,
                        styles.mobileResetButton,
                        !hasAnythingToReset && styles.mobileResetButton_idle,
                    )}
                    onClick={handleReset}
                    aria-label="Сбросить фильтры"
                >
                    <ResetIcon className={styles.mobileResetIcon} />
                </button>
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

            <Popup
                mobileBottomSheet
                open={isMobileSheetOpen}
                onClose={() => setIsMobileSheetOpen(false)}
                title="Фильтры и сортировка"
                closeButtonLabel="Закрыть фильтры"
                className={styles.filterSheet}
                classNames={{
                    header: styles.sheetHeader,
                    title: styles.sheetTitle,
                    closeButton: styles.sheetCloseButton,
                    content: styles.sheetContent,
                }}
            >
                <div className={styles.sheetBody}>
                    <div className={styles.sheetField}>
                        <span className={styles.sheetLabel}>Ограничения</span>
                        <Select
                            options={RESTRICTION_OPTIONS}
                            value={restriction}
                            onChange={handleRestrictionChange}
                            classNames={selectClassNames}
                            aria-label="Фильтр по ограничениям"
                        />
                    </div>

                    <div className={styles.sheetField}>
                        <span className={styles.sheetLabel}>Роль</span>
                        <Select
                            options={ROLE_OPTIONS}
                            value={role}
                            onChange={handleRoleChange}
                            classNames={selectClassNames}
                            aria-label="Фильтр по роли"
                        />
                    </div>

                    <div className={styles.sheetField}>
                        <span className={styles.sheetLabel}>Сортировка</span>
                        <Select
                            options={SORT_OPTIONS}
                            value={sort}
                            onChange={handleSortChange}
                            classNames={selectClassNames}
                            aria-label="Сортировка пользователей"
                        />
                    </div>
                </div>

                <div className={styles.sheetFooter}>
                    <Button
                        type="button"
                        view="secondary"
                        className={styles.sheetResetButton}
                        onClick={handleReset}
                    >
                        Сбросить
                    </Button>
                    <Button
                        type="button"
                        view="primary"
                        className={styles.sheetDoneButton}
                        onClick={() => setIsMobileSheetOpen(false)}
                    >
                        Готово
                    </Button>
                </div>
            </Popup>
        </div>
    );
}
