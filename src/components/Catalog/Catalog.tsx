"use client";

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import ProductListing, {
    type ProductListingEmptyState,
    type ProductListingSortOption,
} from '@/components/ProductListing/ProductListing';
import { setSearchFilterParams, type SearchFilters as SearchFiltersValue } from '@/lib/search-filters';
import type { ProductPage } from '@/types/product-catalog';

type SortValue = 'date' | 'price_asc' | 'price_desc';

const DEFAULT_SORT: SortValue = 'date';

const SORT_OPTIONS: ProductListingSortOption<SortValue>[] = [
    { value: 'date', label: 'Сначала новые' },
    { value: 'price_asc', label: 'Сначала недорогие' },
    { value: 'price_desc', label: 'Сначала дорогие' },
];

const EMPTY_STATE: ProductListingEmptyState = {
    titleWithFilters: 'В этой категории ничего не нашлось',
    titleWithoutFilters: 'В этой категории пока нет товаров',
    descriptionWithFilters:
        'Попробуйте ослабить или сбросить часть фильтров — возможно, нужные товары скрыты ими.',
};

interface CatalogProps {
    category: { name: string; slug: string };
    initialPage: ProductPage;
    sort: SortValue;
    filters: SearchFiltersValue;
    isAuthenticated: boolean;
}

const Catalog = ({
    category,
    initialPage,
    sort,
    filters,
    isAuthenticated,
}: CatalogProps) => {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const slug = encodeURIComponent(category.slug);

    const navigate = (nextSort: SortValue, nextFilters: SearchFiltersValue) => {
        const params = new URLSearchParams();
        if (nextSort !== DEFAULT_SORT) params.set('sort', nextSort);
        setSearchFilterParams(params, nextFilters);
        const query = params.toString();

        startTransition(() => {
            router.replace(`/catalog/${slug}${query ? `?${query}` : ''}`, { scroll: false });
        });
    };

    const handleSortChange = (value: SortValue) => {
        if (value === sort) return;
        navigate(value, filters);
    };

    const handleFiltersChange = (nextFilters: SearchFiltersValue) => {
        navigate(sort, nextFilters);
    };

    const productsParams = new URLSearchParams({ sort });
    setSearchFilterParams(productsParams, filters);

    return (
        <ProductListing
            title={category.name}
            initialPage={initialPage}
            sort={sort}
            sortOptions={SORT_OPTIONS}
            filters={filters}
            isAuthenticated={isAuthenticated}
            isPending={isPending}
            productsUrl={`/api/catalog/${slug}/products?${productsParams.toString()}`}
            emptyState={EMPTY_STATE}
            filterBarAriaLabel="Фильтры каталога"
            onSortChange={handleSortChange}
            onFiltersChange={handleFiltersChange}
        />
    );
};

export default Catalog;
