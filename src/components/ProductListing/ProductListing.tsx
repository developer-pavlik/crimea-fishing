"use client";

import Backlink from '@/components/Backlink/Backlink';
import InfiniteProductGrid from '@/components/InfiniteProductGrid/InfiniteProductGrid';
import SearchFilterBar from '@/components/SearchFilterBar/SearchFilterBar';
import Select from '@/components/ui/Select/Select';
import { Button } from '@/components/ui/Button/Button';
import { pluralizeRu } from '@/lib/pluralize';
import {
    EMPTY_SEARCH_FILTERS,
    hasActiveSearchFilters,
    type SearchFilters as SearchFiltersValue,
} from '@/lib/search-filters';
import type { ProductPage } from '@/types/product-catalog';
import styles from './ProductListing.module.scss';

export interface ProductListingSortOption<TSort extends string> {
    value: TSort;
    label: string;
}

export interface ProductListingEmptyState {
    titleWithFilters: string;
    titleWithoutFilters: string;
    descriptionWithFilters: string;
    descriptionWithoutFilters?: string;
}

export interface ProductListingProps<TSort extends string> {
    title: string;
    totalCount?: number;
    initialPage: ProductPage;
    sort: TSort;
    sortOptions: ProductListingSortOption<TSort>[];
    filters: SearchFiltersValue;
    isAuthenticated: boolean;
    isPending?: boolean;
    productsUrl: string;
    emptyState: ProductListingEmptyState;
    filterBarAriaLabel?: string;
    onSortChange: (value: TSort) => void;
    onFiltersChange: (filters: SearchFiltersValue) => void;
}

const desktopSortClassNames = {
    field: styles.sortSelectField,
    label: styles.sortSelectLabel,
    select: styles.sortSelect,
};

const mobileSortClassNames = {
    field: styles.mobileSortField,
    select: styles.mobileSortSelect,
};

const ProductListing = <TSort extends string>({
    title,
    totalCount,
    initialPage,
    sort,
    sortOptions,
    filters,
    isAuthenticated,
    isPending = false,
    productsUrl,
    emptyState,
    filterBarAriaLabel,
    onSortChange,
    onFiltersChange,
}: ProductListingProps<TSort>) => {
    const hasFilters = hasActiveSearchFilters(filters);
    const isEmpty = initialPage.items.length === 0;

    const emptyTitle = hasFilters
        ? emptyState.titleWithFilters
        : emptyState.titleWithoutFilters;
    const emptyDesc = hasFilters
        ? emptyState.descriptionWithFilters
        : emptyState.descriptionWithoutFilters;

    return (
        <section className={styles.listing}>
            <div className={styles.headerRow}>
                <div className={styles.titleGroup}>
                    <Backlink variant="ghost" />
                    <h1 className={styles.title}>
                        <span>{title}</span>
                        {totalCount !== undefined && (
                            <span className={styles.countBadge}>
                                {totalCount} {pluralizeRu(totalCount, ['товар', 'товара', 'товаров'])}
                            </span>
                        )}
                    </h1>
                </div>

                <div className={styles.desktopSort}>
                    <Select
                        label="Сортировка"
                        options={sortOptions}
                        classNames={desktopSortClassNames}
                        value={sort}
                        onChange={onSortChange}
                        closeOnScroll
                    />
                </div>
            </div>

            <SearchFilterBar
                filters={filters}
                onChange={onFiltersChange}
                ariaLabel={filterBarAriaLabel}
                mobileSort={
                    <Select
                        aria-label="Сортировка"
                        options={sortOptions}
                        classNames={mobileSortClassNames}
                        value={sort}
                        onChange={onSortChange}
                        closeOnScroll
                    />
                }
            />

            <div className={styles.content} aria-busy={isPending}>
                {isEmpty ? (
                    <div className={styles.emptyState} role="status">
                        <svg
                            width="84"
                            height="84"
                            viewBox="0 0 96 96"
                            fill="none"
                            aria-hidden="true"
                        >
                            <circle cx="48" cy="48" r="44" fill="#EBF7FC" />
                            <path
                                d="M22 64C28 60 34 60 40 64C46 68 52 68 58 64C64 60 70 60 76 64"
                                stroke="#31A5D9"
                                strokeWidth="3"
                                strokeLinecap="round"
                            />
                            <path
                                d="M28 73C34 69 40 69 46 73C52 77 58 77 64 73"
                                stroke="#93DFFC"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                            />
                            <path
                                d="M48 22V56"
                                stroke="#16364A"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                            />
                            <ellipse
                                cx="48"
                                cy="44"
                                rx="8"
                                ry="12"
                                fill="#FFFFFF"
                                stroke="#16364A"
                                strokeWidth="2.5"
                            />
                            <path
                                d="M40.5 42C42 36 45 32 48 32C51 32 54 36 55.5 42H40.5Z"
                                fill="#E56464"
                            />
                        </svg>
                        <h2 className={styles.emptyTitle}>{emptyTitle}</h2>
                        {emptyDesc && <p className={styles.emptyDesc}>{emptyDesc}</p>}
                        {hasFilters && (
                            <Button
                                view="primary"
                                onClick={() => onFiltersChange(EMPTY_SEARCH_FILTERS)}
                            >
                                Сбросить фильтры
                            </Button>
                        )}
                    </div>
                ) : (
                    <InfiniteProductGrid
                        key={productsUrl}
                        initialPage={initialPage}
                        isAuthenticated={isAuthenticated}
                        productsUrl={productsUrl}
                    />
                )}
            </div>
        </section>
    );
};

export default ProductListing;
