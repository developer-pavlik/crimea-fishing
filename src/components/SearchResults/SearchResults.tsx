"use client";

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import InfiniteProductGrid from '@/components/InfiniteProductGrid/InfiniteProductGrid';
import SearchFilterBar from '@/components/SearchFilterBar/SearchFilterBar';
import Select from '@/components/ui/Select/Select';
import { Button } from '@/components/ui/Button/Button';
import { pluralizeRu } from '@/lib/pluralize';
import {
    EMPTY_SEARCH_FILTERS,
    hasActiveSearchFilters,
    setSearchFilterParams,
    type SearchFilters as SearchFiltersValue,
    type SearchSort,
} from '@/lib/search-filters';
import type { ProductPage } from '@/types/product-catalog';
import styles from './SearchResults.module.scss';

const SORT_OPTIONS: { value: SearchSort; label: string }[] = [
    { value: 'relevance', label: 'По умолчанию' },
    { value: 'newest', label: 'Сначала новые' },
    { value: 'price_asc', label: 'Сначала недорогие' },
    { value: 'price_desc', label: 'Сначала дорогие' },
];

const desktopSortClassNames = {
    field: styles.sortSelectField,
    label: styles.sortSelectLabel,
    select: styles.sortSelect,
};

const mobileSortClassNames = {
    field: styles.mobileSortField,
    select: styles.mobileSortSelect,
};

interface SearchResultsProps {
    initialPage: ProductPage;
    totalCount: number;
    query: string;
    sort: SearchSort;
    filters: SearchFiltersValue;
    isAuthenticated: boolean;
}

const SearchResults = ({
    initialPage,
    totalCount,
    query,
    sort,
    filters,
    isAuthenticated,
}: SearchResultsProps) => {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const navigate = (nextSort: SearchSort, nextFilters: SearchFiltersValue) => {
        const params = new URLSearchParams({ q: query });
        if (nextSort !== 'relevance') params.set('sort', nextSort);
        setSearchFilterParams(params, nextFilters);

        startTransition(() => {
            router.replace(`/search?${params.toString()}`, { scroll: false });
        });
    };

    const handleSortChange = (value: SearchSort) => {
        if (value === sort) return;
        navigate(value, filters);
    };

    const handleFiltersChange = (nextFilters: SearchFiltersValue) => {
        navigate(sort, nextFilters);
    };

    const handleResetFilters = () => {
        navigate(sort, EMPTY_SEARCH_FILTERS);
    };

    const productsParams = new URLSearchParams({ q: query, sort });
    setSearchFilterParams(productsParams, filters);

    const hasFilters = hasActiveSearchFilters(filters);
    const isEmpty = initialPage.items.length === 0;

    return (
        <section className={styles.searchResults}>
            <div className={styles.headerRow}>
                <h1 className={styles.searchResultsTitle}>
                    <span>По запросу «{query}»</span>
                    <span className={styles.countBadge}>
                        {totalCount} {pluralizeRu(totalCount, ['товар', 'товара', 'товаров'])}
                    </span>
                </h1>

                <div className={styles.desktopSort}>
                    <Select
                        label="Сортировка"
                        options={SORT_OPTIONS}
                        classNames={desktopSortClassNames}
                        value={sort}
                        onChange={handleSortChange}
                        closeOnScroll
                    />
                </div>
            </div>

            <SearchFilterBar
                filters={filters}
                onChange={handleFiltersChange}
                mobileSort={
                    <Select
                        aria-label="Сортировка"
                        options={SORT_OPTIONS}
                        classNames={mobileSortClassNames}
                        value={sort}
                        onChange={handleSortChange}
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
                        <h2 className={styles.emptyTitle}>По вашему запросу ничего не нашлось</h2>
                        <p className={styles.emptyDesc}>
                            {hasFilters
                                ? 'Попробуйте ослабить или сбросить часть фильтров — возможно, нужные товары скрыты ими.'
                                : 'Проверьте написание запроса или попробуйте более общее название снасти.'}
                        </p>
                        {hasFilters && (
                            <Button view="primary" onClick={handleResetFilters}>
                                Сбросить фильтры
                            </Button>
                        )}
                    </div>
                ) : (
                    <InfiniteProductGrid
                        key={productsParams.toString()}
                        initialPage={initialPage}
                        isAuthenticated={isAuthenticated}
                        productsUrl={`/api/search/products?${productsParams.toString()}`}
                    />
                )}
            </div>
        </section>
    );
};

export default SearchResults;
