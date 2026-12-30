'use client';

import { useMemo, useState } from 'react';
import TextInput from '@/components/ui/TextInput/TextInput';
import Select, {
    type SelectClassNames,
    type SelectOption,
} from '@/components/ui/Select/Select';
import type { ComboboxSelectClassNames } from '@/components/ui/ComboboxSelect/ComboboxSelect';
import AdminUserSelect from '@/components/AdminUserSelect/AdminUserSelect';
import { Button } from '@/components/ui/Button/Button';
import {
    DEFAULT_ADMIN_PRODUCTS_CATEGORY,
    DEFAULT_ADMIN_PRODUCTS_CONDITION,
    DEFAULT_ADMIN_PRODUCTS_SORT,
    DEFAULT_ADMIN_PRODUCTS_VISIBILITY,
    UNCATEGORIZED_CATEGORY_FILTER,
    type AdminProductCategoryOption,
    type AdminProductsConditionFilter,
    type AdminProductsSort,
    type AdminProductsVisibilityFilter,
} from '@/types/admin-products';
import type { AdminUserGridItem } from '@/types/admin-users';
import SearchIcon from '../../../../public/icons/search.svg';
import ResetIcon from '../../../../public/icons/reset.svg';
import styles from '../../AdminUsersTable/AdminUsersFilters/AdminUsersFilters.module.scss';

export interface AdminProductsFiltersProps {
    categories: AdminProductCategoryOption[];
    search?: string;
    seller?: string | null;
    selectedSeller?: AdminUserGridItem | null;
    category?: string;
    condition?: string;
    visibility?: string;
    sort?: string;
    onSearchChange?: (value: string) => void;
    onSellerChange?: (
        value: string | null,
        user?: AdminUserGridItem | null,
    ) => void;
    onCategoryChange?: (value: string) => void;
    onConditionChange?: (value: string) => void;
    onVisibilityChange?: (value: string) => void;
    onSortChange?: (value: string) => void;
    onReset?: () => void;
}

export const CONDITION_OPTIONS: SelectOption<AdminProductsConditionFilter>[] = [
    { value: 'all', label: 'Любое состояние' },
    { value: 'new', label: 'Новое' },
    { value: 'used', label: 'Б/у' },
];

export const VISIBILITY_OPTIONS: SelectOption<AdminProductsVisibilityFilter>[] = [
    { value: 'all', label: 'Любая видимость' },
    { value: 'visible', label: 'Видимые' },
    { value: 'hidden', label: 'Скрытые' },
];

export const SORT_OPTIONS: SelectOption<AdminProductsSort>[] = [
    { value: 'newest', label: 'Сначала новые' },
    { value: 'oldest', label: 'Сначала старые' },
    { value: 'price_asc', label: 'Сначала дешевле' },
    { value: 'price_desc', label: 'Сначала дороже' },
];

const selectClassNames: SelectClassNames = {
    field: styles.selectField,
    select: styles.select,
    popover: styles.popover,
    item: styles.item,
};

const userSelectClassNames: ComboboxSelectClassNames = {
    field: styles.selectField,
    select: styles.select,
};

export default function AdminProductsFilters({
    categories,
    search: controlledSearch,
    seller: controlledSeller,
    selectedSeller,
    category: controlledCategory,
    condition: controlledCondition,
    visibility: controlledVisibility,
    sort: controlledSort,
    onSearchChange,
    onSellerChange,
    onCategoryChange,
    onConditionChange,
    onVisibilityChange,
    onSortChange,
    onReset,
}: AdminProductsFiltersProps) {
    const [internalSearch, setInternalSearch] = useState('');
    const [internalSeller, setInternalSeller] = useState<string | null>(null);
    const [internalCategory, setInternalCategory] = useState<string>(
        DEFAULT_ADMIN_PRODUCTS_CATEGORY,
    );
    const [internalCondition, setInternalCondition] = useState<string>(
        DEFAULT_ADMIN_PRODUCTS_CONDITION,
    );
    const [internalVisibility, setInternalVisibility] = useState<string>(
        DEFAULT_ADMIN_PRODUCTS_VISIBILITY,
    );
    const [internalSort, setInternalSort] = useState<string>(
        DEFAULT_ADMIN_PRODUCTS_SORT,
    );

    const search =
        controlledSearch !== undefined ? controlledSearch : internalSearch;
    const seller =
        controlledSeller !== undefined ? controlledSeller : internalSeller;
    const category =
        controlledCategory !== undefined
            ? controlledCategory
            : internalCategory;
    const condition =
        controlledCondition !== undefined
            ? controlledCondition
            : internalCondition;
    const visibility =
        controlledVisibility !== undefined
            ? controlledVisibility
            : internalVisibility;
    const sort = controlledSort !== undefined ? controlledSort : internalSort;

    const categoryOptions = useMemo<SelectOption[]>(
        () => [
            { value: DEFAULT_ADMIN_PRODUCTS_CATEGORY, label: 'Все категории' },
            { value: UNCATEGORIZED_CATEGORY_FILTER, label: 'Без категории' },
            ...categories.map((item) => ({
                value: item.id,
                label: item.name,
            })),
        ],
        [categories],
    );

    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        if (controlledSearch === undefined) setInternalSearch(val);
        onSearchChange?.(val);
    };

    const handleSellerChange = (
        val: string | null,
        user: AdminUserGridItem | null,
    ) => {
        if (controlledSeller === undefined) setInternalSeller(val);
        onSellerChange?.(val, user);
    };

    const handleCategoryChange = (val: string) => {
        if (controlledCategory === undefined) setInternalCategory(val);
        onCategoryChange?.(val);
    };

    const handleConditionChange = (val: string) => {
        if (controlledCondition === undefined) setInternalCondition(val);
        onConditionChange?.(val);
    };

    const handleVisibilityChange = (val: string) => {
        if (controlledVisibility === undefined) setInternalVisibility(val);
        onVisibilityChange?.(val);
    };

    const handleSortChange = (val: string) => {
        if (controlledSort === undefined) setInternalSort(val);
        onSortChange?.(val);
    };

    const handleReset = () => {
        if (controlledSearch === undefined) setInternalSearch('');
        if (controlledSeller === undefined) setInternalSeller(null);
        if (controlledCategory === undefined) {
            setInternalCategory(DEFAULT_ADMIN_PRODUCTS_CATEGORY);
        }
        if (controlledCondition === undefined) {
            setInternalCondition(DEFAULT_ADMIN_PRODUCTS_CONDITION);
        }
        if (controlledVisibility === undefined) {
            setInternalVisibility(DEFAULT_ADMIN_PRODUCTS_VISIBILITY);
        }
        if (controlledSort === undefined) {
            setInternalSort(DEFAULT_ADMIN_PRODUCTS_SORT);
        }
        onReset?.();
    };

    return (
        <div className={styles.container}>
            <div className={styles.search}>
                <SearchIcon className={styles.searchIcon} />
                <TextInput
                    type="text"
                    className={styles.searchInput}
                    placeholder="Поиск по названию, ID"
                    value={search}
                    onChange={handleSearchChange}
                />
            </div>

            <div className={styles.controls}>
                <AdminUserSelect
                    value={seller}
                    selectedUser={selectedSeller}
                    onChange={handleSellerChange}
                    classNames={userSelectClassNames}
                    aria-label="Фильтр по пользователю"
                />

                <Select
                    options={categoryOptions}
                    value={category}
                    onChange={handleCategoryChange}
                    classNames={selectClassNames}
                    aria-label="Фильтр по категории"
                />

                <Select
                    options={CONDITION_OPTIONS}
                    value={condition}
                    onChange={handleConditionChange}
                    classNames={selectClassNames}
                    aria-label="Фильтр по состоянию товара"
                />

                <Select
                    options={VISIBILITY_OPTIONS}
                    value={visibility}
                    onChange={handleVisibilityChange}
                    classNames={selectClassNames}
                    aria-label="Фильтр по видимости товара"
                />

                <Select
                    options={SORT_OPTIONS}
                    value={sort}
                    onChange={handleSortChange}
                    classNames={selectClassNames}
                    aria-label="Сортировка товаров"
                />

                <Button
                    type="button"
                    className={styles.resetButton}
                    view="secondary"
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
