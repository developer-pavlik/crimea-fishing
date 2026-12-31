"use client";

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import ProductListing, {
    type ProductListingEmptyState,
    type ProductListingSortOption,
} from '@/components/ProductListing/ProductListing';
import {
    setSearchFilterParams,
    type SearchFilters as SearchFiltersValue,
    type SearchSort,
} from '@/lib/search-filters';
import type { ProductPage } from '@/types/product-catalog';

const SORT_OPTIONS: ProductListingSortOption<SearchSort>[] = [
    { value: 'relevance', label: 'По умолчанию' },
    { value: 'newest', label: 'Сначала новые' },
    { value: 'price_asc', label: 'Сначала недорогие' },
    { value: 'price_desc', label: 'Сначала дорогие' },
];

const EMPTY_STATE: ProductListingEmptyState = {
    titleWithFilters: 'По вашему запросу ничего не нашлось',
    titleWithoutFilters: 'По вашему запросу ничего не нашлось',
    descriptionWithFilters:
        'Попробуйте ослабить или сбросить часть фильтров — возможно, нужные товары скрыты ими.',
    descriptionWithoutFilters:
        'Проверьте написание запроса или попробуйте более общее название снасти.',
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

    const productsParams = new URLSearchParams({ q: query, sort });
    setSearchFilterParams(productsParams, filters);

    return (
        <ProductListing
            title={`По запросу «${query}»`}
            totalCount={totalCount}
            initialPage={initialPage}
            sort={sort}
            sortOptions={SORT_OPTIONS}
            filters={filters}
            isAuthenticated={isAuthenticated}
            isPending={isPending}
            productsUrl={`/api/search/products?${productsParams.toString()}`}
            emptyState={EMPTY_STATE}
            filterBarAriaLabel="Фильтры поиска"
            onSortChange={handleSortChange}
            onFiltersChange={handleFiltersChange}
        />
    );
};

export default SearchResults;
