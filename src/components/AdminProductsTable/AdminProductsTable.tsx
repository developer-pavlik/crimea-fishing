'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import cn from 'clsx';
import { deleteProduct, setProductHidden } from '@/actions/products';
import ProductTile from '@/components/ProductTile/ProductTile';
import type { ProductTileMenuItem } from '@/components/ProductTileMenu/ProductTileMenu';
import PopupConfirmDeleteProduct from '@/components/PopupConfirmDeleteProduct/PopupConfirmDeleteProduct';
import {
    DEFAULT_ADMIN_PRODUCTS_CATEGORY,
    DEFAULT_ADMIN_PRODUCTS_CONDITION,
    DEFAULT_ADMIN_PRODUCTS_SELLER,
    DEFAULT_ADMIN_PRODUCTS_SORT,
    DEFAULT_ADMIN_PRODUCTS_STATUS,
    DEFAULT_ADMIN_PRODUCTS_VISIBILITY,
    isAdminProductsConditionFilter,
    isAdminProductsSort,
    isAdminProductsStatusFilter,
    isAdminProductsVisibilityFilter,
    normalizeAdminProductsSearch,
    type AdminProductCategoryOption,
    type AdminProductGridItem,
    type AdminProductStatusCounts,
    type AdminProductsConditionFilter,
    type AdminProductsPage,
    type AdminProductsSort,
    type AdminProductsStatusFilter,
    type AdminProductsVisibilityFilter,
} from '@/types/admin-products';
import type { AdminUserGridItem } from '@/types/admin-users';
import AdminProductsFilters from './AdminProductsFilters/AdminProductsFilters';
import AdminProductModerationModal from './AdminProductModerationModal/AdminProductModerationModal';
import styles from './AdminProductsTable.module.scss';

const SEARCH_DEBOUNCE_MS = 350;
const REQUEST_TIMEOUT_MS = 5_000;
const MAX_AUTOMATIC_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 400;

const numberFormat = new Intl.NumberFormat('ru-RU');

const STATUS_TABS: Array<{
    value: AdminProductsStatusFilter;
    label: string;
    isHighlight?: boolean;
}> = [
    { value: 'all', label: 'Все' },
    { value: 'pending', label: 'На модерации', isHighlight: true },
    { value: 'approved', label: 'Опубликованы' },
    { value: 'rejected', label: 'Отклонены' },
];

interface QueryState {
    search: string;
    status: AdminProductsStatusFilter;
    visibility: AdminProductsVisibilityFilter;
    seller: string;
    category: string;
    condition: AdminProductsConditionFilter;
    sort: AdminProductsSort;
}

class ProductsLoadError extends Error {
    constructor(
        message: string,
        readonly retryable = false,
    ) {
        super(message);
        this.name = 'ProductsLoadError';
    }
}

function isRetryableStatus(status: number): boolean {
    return status === 408 || status === 429 || status >= 500;
}

function isAdminProductsPage(value: unknown): value is AdminProductsPage {
    return (
        typeof value === 'object' &&
        value !== null &&
        'items' in value &&
        Array.isArray(value.items) &&
        'nextCursor' in value &&
        (typeof value.nextCursor === 'string' || value.nextCursor === null) &&
        'hasMore' in value &&
        typeof value.hasMore === 'boolean'
    );
}

function getResponseError(value: unknown): string | undefined {
    if (
        typeof value === 'object' &&
        value !== null &&
        'error' in value &&
        typeof value.error === 'string'
    ) {
        return value.error;
    }

    return undefined;
}

function waitForRetry(delay: number, signal: AbortSignal): Promise<boolean> {
    return new Promise((resolve) => {
        const timer = setTimeout(() => finish(true), delay);

        function finish(shouldContinue: boolean) {
            clearTimeout(timer);
            signal.removeEventListener('abort', onAbort);
            resolve(shouldContinue);
        }

        function onAbort() {
            finish(false);
        }

        signal.addEventListener('abort', onAbort, { once: true });
        if (signal.aborted) {
            finish(false);
        }
    });
}

function syncSellerSearchParam(nextSeller: string) {
    if (typeof window === 'undefined') {
        return;
    }

    const url = new URL(window.location.href);
    if (nextSeller === DEFAULT_ADMIN_PRODUCTS_SELLER) {
        url.searchParams.delete('seller');
    } else {
        url.searchParams.set('seller', nextSeller);
    }

    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
        window.history.replaceState(window.history.state, '', nextUrl);
    }
}

function syncStatusSearchParam(nextStatus: AdminProductsStatusFilter) {
    if (typeof window === 'undefined') {
        return;
    }

    const url = new URL(window.location.href);
    if (nextStatus === DEFAULT_ADMIN_PRODUCTS_STATUS) {
        url.searchParams.delete('status');
    } else {
        url.searchParams.set('status', nextStatus);
    }

    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
        window.history.replaceState(window.history.state, '', nextUrl);
    }
}

function syncVisibilitySearchParam(
    nextVisibility: AdminProductsVisibilityFilter,
) {
    if (typeof window === 'undefined') {
        return;
    }

    const url = new URL(window.location.href);
    if (nextVisibility === DEFAULT_ADMIN_PRODUCTS_VISIBILITY) {
        url.searchParams.delete('visibility');
    } else {
        url.searchParams.set('visibility', nextVisibility);
    }

    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
        window.history.replaceState(window.history.state, '', nextUrl);
    }
}

export interface AdminProductsTableProps {
    initialPage: AdminProductsPage | null;
    initialStatusCounts?: AdminProductStatusCounts | null;
    categories?: AdminProductCategoryOption[];
    initialStatus?: AdminProductsStatusFilter;
    initialVisibility?: AdminProductsVisibilityFilter;
    initialSeller?: string;
    initialSelectedSeller?: AdminUserGridItem | null;
    isInitialLoading?: boolean;
}

export default function AdminProductsTable({
    initialPage,
    initialStatusCounts = null,
    categories = [],
    initialStatus = DEFAULT_ADMIN_PRODUCTS_STATUS,
    initialVisibility = DEFAULT_ADMIN_PRODUCTS_VISIBILITY,
    initialSeller = DEFAULT_ADMIN_PRODUCTS_SELLER,
    initialSelectedSeller = null,
    isInitialLoading = false,
}: AdminProductsTableProps) {
    const router = useRouter();

    const [items, setItems] = useState<AdminProductGridItem[]>(
        initialPage?.items ?? [],
    );
    const [statusCounts, setStatusCounts] =
        useState<AdminProductStatusCounts | null>(initialStatusCounts);
    const [nextCursor, setNextCursor] = useState<string | null>(
        initialPage?.nextCursor ?? null,
    );
    const [hasMore, setHasMore] = useState<boolean>(
        initialPage?.hasMore ?? false,
    );
    const [hasLoadedMore, setHasLoadedMore] = useState(false);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [isFiltering, setIsFiltering] = useState(isInitialLoading);
    const [error, setError] = useState<string | null>(
        initialPage === null && !isInitialLoading
            ? 'Не удалось загрузить товары. Попробуйте ещё раз.'
            : null,
    );

    const [searchInput, setSearchInput] = useState('');
    const [status, setStatus] = useState<AdminProductsStatusFilter>(
        initialStatus,
    );
    const [visibility, setVisibility] = useState<AdminProductsVisibilityFilter>(
        initialVisibility,
    );
    const [seller, setSeller] = useState<string>(initialSeller);
    const [selectedSeller, setSelectedSeller] =
        useState<AdminUserGridItem | null>(initialSelectedSeller);
    const [category, setCategory] = useState<string>(
        DEFAULT_ADMIN_PRODUCTS_CATEGORY,
    );
    const [condition, setCondition] = useState<AdminProductsConditionFilter>(
        DEFAULT_ADMIN_PRODUCTS_CONDITION,
    );
    const [sort, setSort] = useState<AdminProductsSort>(
        DEFAULT_ADMIN_PRODUCTS_SORT,
    );

    const [selectedProduct, setSelectedProduct] =
        useState<AdminProductGridItem | null>(null);
    const [modalRejectMode, setModalRejectMode] = useState(false);
    const [isModerating, setIsModerating] = useState(false);
    const [moderationError, setModerationError] = useState<string | null>(null);

    const [togglingHiddenId, setTogglingHiddenId] = useState<string | null>(
        null,
    );
    const [deleteTarget, setDeleteTarget] =
        useState<AdminProductGridItem | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | undefined>(
        undefined,
    );

    const mountedRef = useRef(false);
    const loadingMoreRef = useRef(false);
    const sentinelRef = useRef<HTMLDivElement | null>(null);
    const activeControllerRef = useRef<AbortController | null>(null);
    const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const appliedQueryRef = useRef<QueryState>({
        search: '',
        status: initialStatus,
        visibility: initialVisibility,
        seller: initialSeller,
        category: DEFAULT_ADMIN_PRODUCTS_CATEGORY,
        condition: DEFAULT_ADMIN_PRODUCTS_CONDITION,
        sort: DEFAULT_ADMIN_PRODUCTS_SORT,
    });
    const lastFailedAppendRef = useRef(false);

    useEffect(() => {
        mountedRef.current = true;

        return () => {
            mountedRef.current = false;
            if (searchTimerRef.current) {
                clearTimeout(searchTimerRef.current);
            }
            activeControllerRef.current?.abort();
        };
    }, []);

    const fetchPage = useCallback(
        async (
            query: QueryState,
            cursor: string | null,
            append: boolean,
            includeCounts = false,
        ) => {
            if (append && loadingMoreRef.current) {
                return;
            }

            if (!append) {
                activeControllerRef.current?.abort();
                loadingMoreRef.current = false;
            }

            const controller = new AbortController();
            activeControllerRef.current = controller;

            if (append) {
                loadingMoreRef.current = true;
                setIsLoadingMore(true);
            } else {
                appliedQueryRef.current = query;
                setIsLoadingMore(false);
                setIsFiltering(true);
            }
            setError(null);
            lastFailedAppendRef.current = append;

            try {
                for (
                    let retry = 0;
                    retry <= MAX_AUTOMATIC_RETRIES;
                    retry += 1
                ) {
                    if (controller.signal.aborted || !mountedRef.current) {
                        return;
                    }

                    const requestController = new AbortController();
                    const abortRequest = () => requestController.abort();
                    controller.signal.addEventListener('abort', abortRequest, {
                        once: true,
                    });

                    let timedOut = false;
                    const timeout = setTimeout(() => {
                        timedOut = true;
                        requestController.abort();
                    }, REQUEST_TIMEOUT_MS);

                    try {
                        const url = new URL(
                            '/api/admin/products',
                            window.location.origin,
                        );
                        if (query.search) {
                            url.searchParams.set('search', query.search);
                        }
                        if (query.status !== DEFAULT_ADMIN_PRODUCTS_STATUS) {
                            url.searchParams.set('status', query.status);
                        }
                        if (
                            query.visibility !==
                            DEFAULT_ADMIN_PRODUCTS_VISIBILITY
                        ) {
                            url.searchParams.set(
                                'visibility',
                                query.visibility,
                            );
                        }
                        if (
                            query.category !== DEFAULT_ADMIN_PRODUCTS_CATEGORY
                        ) {
                            url.searchParams.set('category', query.category);
                        }
                        if (query.seller !== DEFAULT_ADMIN_PRODUCTS_SELLER) {
                            url.searchParams.set('seller', query.seller);
                        }
                        if (
                            query.condition !== DEFAULT_ADMIN_PRODUCTS_CONDITION
                        ) {
                            url.searchParams.set('condition', query.condition);
                        }
                        if (query.sort !== DEFAULT_ADMIN_PRODUCTS_SORT) {
                            url.searchParams.set('sort', query.sort);
                        }
                        if (cursor) {
                            url.searchParams.set('cursor', cursor);
                        }
                        if (includeCounts) {
                            url.searchParams.set('includeCounts', '1');
                        }

                        const response = await fetch(url, {
                            signal: requestController.signal,
                        });
                        let result: unknown;

                        try {
                            result = await response.json();
                        } catch {
                            throw new ProductsLoadError(
                                response.ok
                                    ? 'Сервер вернул некорректный список товаров.'
                                    : 'Не удалось загрузить товары. Попробуйте ещё раз.',
                                !response.ok &&
                                    isRetryableStatus(response.status),
                            );
                        }

                        if (!response.ok) {
                            throw new ProductsLoadError(
                                getResponseError(result) ??
                                    'Не удалось загрузить товары. Попробуйте ещё раз.',
                                isRetryableStatus(response.status),
                            );
                        }

                        if (!isAdminProductsPage(result)) {
                            throw new ProductsLoadError(
                                'Сервер вернул некорректный список товаров.',
                            );
                        }

                        if (controller.signal.aborted || !mountedRef.current) {
                            return;
                        }

                        if (append) {
                            setItems((current) => {
                                const seen = new Set(
                                    current.map((item) => item.id),
                                );
                                const nextItems = result.items.filter(
                                    (item) => !seen.has(item.id),
                                );
                                return [...current, ...nextItems];
                            });
                            setHasLoadedMore(true);
                        } else {
                            setItems(result.items);
                            setHasLoadedMore(false);
                        }

                        if (result.statusCounts) {
                            setStatusCounts(result.statusCounts);
                        }

                        setNextCursor(result.nextCursor);
                        setHasMore(result.hasMore);
                        return;
                    } catch (loadError) {
                        if (controller.signal.aborted || !mountedRef.current) {
                            return;
                        }

                        const shouldRetry =
                            timedOut ||
                            (loadError instanceof ProductsLoadError
                                ? loadError.retryable
                                : loadError instanceof TypeError);

                        if (shouldRetry && retry < MAX_AUTOMATIC_RETRIES) {
                            const delay = RETRY_BASE_DELAY_MS * 2 ** retry;
                            const shouldContinue = await waitForRetry(
                                delay,
                                controller.signal,
                            );

                            if (shouldContinue) {
                                continue;
                            }

                            return;
                        }

                        if (!append) {
                            setItems([]);
                            setNextCursor(null);
                            setHasMore(false);
                            setHasLoadedMore(false);
                        }
                        setError(
                            timedOut
                                ? 'Не удалось загрузить товары: превышено время ожидания.'
                                : loadError instanceof ProductsLoadError
                                  ? loadError.message
                                  : 'Не удалось загрузить товары. Попробуйте ещё раз.',
                        );
                        return;
                    } finally {
                        clearTimeout(timeout);
                        controller.signal.removeEventListener(
                            'abort',
                            abortRequest,
                        );
                    }
                }
            } finally {
                if (activeControllerRef.current === controller) {
                    activeControllerRef.current = null;
                }
                if (append) {
                    loadingMoreRef.current = false;
                }
                if (mountedRef.current) {
                    if (append) {
                        setIsLoadingMore(false);
                    } else {
                        setIsFiltering(false);
                    }
                }
            }
        },
        [],
    );

    const clearPendingSearch = () => {
        if (searchTimerRef.current) {
            clearTimeout(searchTimerRef.current);
            searchTimerRef.current = null;
        }
    };

    const handleStatusTabChange = (nextStatus: AdminProductsStatusFilter) => {
        if (!isAdminProductsStatusFilter(nextStatus) || nextStatus === status) {
            return;
        }
        clearPendingSearch();
        setStatus(nextStatus);
        syncStatusSearchParam(nextStatus);
        void fetchPage(
            {
                search: normalizeAdminProductsSearch(searchInput),
                status: nextStatus,
                visibility,
                seller,
                category,
                condition,
                sort,
            },
            null,
            false,
        );
    };

    const handleSearchChange = (value: string) => {
        setSearchInput(value);
        clearPendingSearch();

        const normalized = normalizeAdminProductsSearch(value);
        searchTimerRef.current = setTimeout(() => {
            searchTimerRef.current = null;
            if (normalized === appliedQueryRef.current.search) {
                return;
            }
            void fetchPage(
                {
                    search: normalized,
                    status,
                    visibility,
                    seller,
                    category,
                    condition,
                    sort,
                },
                null,
                false,
            );
        }, SEARCH_DEBOUNCE_MS);
    };

    const handleSellerChange = (
        value: string | null,
        user?: AdminUserGridItem | null,
    ) => {
        const nextSeller = value ?? DEFAULT_ADMIN_PRODUCTS_SELLER;
        if (nextSeller === seller) {
            return;
        }
        clearPendingSearch();
        setSeller(nextSeller);
        setSelectedSeller(
            nextSeller === DEFAULT_ADMIN_PRODUCTS_SELLER ? null : (user ?? null),
        );
        syncSellerSearchParam(nextSeller);
        void fetchPage(
            {
                search: normalizeAdminProductsSearch(searchInput),
                status,
                visibility,
                seller: nextSeller,
                category,
                condition,
                sort,
            },
            null,
            false,
        );
    };

    const handleCategoryChange = (value: string) => {
        if (value === category) {
            return;
        }
        clearPendingSearch();
        setCategory(value);
        void fetchPage(
            {
                search: normalizeAdminProductsSearch(searchInput),
                status,
                visibility,
                seller,
                category: value,
                condition,
                sort,
            },
            null,
            false,
        );
    };

    const handleConditionChange = (value: string) => {
        if (
            !isAdminProductsConditionFilter(value) ||
            value === condition
        ) {
            return;
        }
        clearPendingSearch();
        setCondition(value);
        void fetchPage(
            {
                search: normalizeAdminProductsSearch(searchInput),
                status,
                visibility,
                seller,
                category,
                condition: value,
                sort,
            },
            null,
            false,
        );
    };

    const handleVisibilityChange = (value: string) => {
        if (
            !isAdminProductsVisibilityFilter(value) ||
            value === visibility
        ) {
            return;
        }
        clearPendingSearch();
        setVisibility(value);
        syncVisibilitySearchParam(value);
        void fetchPage(
            {
                search: normalizeAdminProductsSearch(searchInput),
                status,
                visibility: value,
                seller,
                category,
                condition,
                sort,
            },
            null,
            false,
        );
    };

    const handleSortChange = (value: string) => {
        if (!isAdminProductsSort(value) || value === sort) {
            return;
        }
        clearPendingSearch();
        setSort(value);
        void fetchPage(
            {
                search: normalizeAdminProductsSearch(searchInput),
                status,
                visibility,
                seller,
                category,
                condition,
                sort: value,
            },
            null,
            false,
        );
    };

    const handleReset = () => {
        clearPendingSearch();
        const isAlreadyDefault =
            searchInput === '' &&
            visibility === DEFAULT_ADMIN_PRODUCTS_VISIBILITY &&
            seller === DEFAULT_ADMIN_PRODUCTS_SELLER &&
            category === DEFAULT_ADMIN_PRODUCTS_CATEGORY &&
            condition === DEFAULT_ADMIN_PRODUCTS_CONDITION &&
            sort === DEFAULT_ADMIN_PRODUCTS_SORT &&
            appliedQueryRef.current.search === '' &&
            appliedQueryRef.current.visibility ===
                DEFAULT_ADMIN_PRODUCTS_VISIBILITY &&
            appliedQueryRef.current.seller === DEFAULT_ADMIN_PRODUCTS_SELLER &&
            appliedQueryRef.current.category ===
                DEFAULT_ADMIN_PRODUCTS_CATEGORY &&
            appliedQueryRef.current.condition ===
                DEFAULT_ADMIN_PRODUCTS_CONDITION &&
            appliedQueryRef.current.sort === DEFAULT_ADMIN_PRODUCTS_SORT &&
            error === null;

        setSearchInput('');
        setVisibility(DEFAULT_ADMIN_PRODUCTS_VISIBILITY);
        setSeller(DEFAULT_ADMIN_PRODUCTS_SELLER);
        setSelectedSeller(null);
        setCategory(DEFAULT_ADMIN_PRODUCTS_CATEGORY);
        setCondition(DEFAULT_ADMIN_PRODUCTS_CONDITION);
        setSort(DEFAULT_ADMIN_PRODUCTS_SORT);
        syncVisibilitySearchParam(DEFAULT_ADMIN_PRODUCTS_VISIBILITY);
        syncSellerSearchParam(DEFAULT_ADMIN_PRODUCTS_SELLER);

        if (isAlreadyDefault) {
            return;
        }

        void fetchPage(
            {
                search: '',
                status,
                visibility: DEFAULT_ADMIN_PRODUCTS_VISIBILITY,
                seller: DEFAULT_ADMIN_PRODUCTS_SELLER,
                category: DEFAULT_ADMIN_PRODUCTS_CATEGORY,
                condition: DEFAULT_ADMIN_PRODUCTS_CONDITION,
                sort: DEFAULT_ADMIN_PRODUCTS_SORT,
            },
            null,
            false,
        );
    };

    const handleLoadMore = useCallback(() => {
        if (
            !hasMore ||
            !nextCursor ||
            loadingMoreRef.current ||
            isFiltering
        ) {
            return;
        }

        void fetchPage(appliedQueryRef.current, nextCursor, true);
    }, [fetchPage, hasMore, isFiltering, nextCursor]);

    const handleRetry = useCallback(() => {
        if (lastFailedAppendRef.current && nextCursor) {
            void fetchPage(appliedQueryRef.current, nextCursor, true);
            return;
        }

        void fetchPage(
            {
                search: normalizeAdminProductsSearch(searchInput),
                status,
                visibility,
                seller,
                category,
                condition,
                sort,
            },
            null,
            false,
            statusCounts === null,
        );
    }, [
        category,
        condition,
        fetchPage,
        nextCursor,
        searchInput,
        seller,
        sort,
        status,
        statusCounts,
        visibility,
    ]);

    useEffect(() => {
        const sentinel = sentinelRef.current;

        if (!sentinel || !hasMore || isLoadingMore || isFiltering || error) {
            return;
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry?.isIntersecting) {
                    handleLoadMore();
                }
            },
            { rootMargin: '200px 0px' },
        );

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [error, handleLoadMore, hasMore, isFiltering, isLoadingMore]);

    const handleOpenProductModal = useCallback(
        (product: AdminProductGridItem, rejectMode = false) => {
            setModerationError(null);
            setModalRejectMode(rejectMode);
            setSelectedProduct(product);
        },
        [],
    );

    const handleModerate = useCallback(
        async (
            product: AdminProductGridItem,
            nextStatus: 'approved' | 'rejected',
            reason?: string,
        ) => {
            if (isModerating) return;

            setIsModerating(true);
            setModerationError(null);

            try {
                const response = await fetch(
                    `/api/admin/products/${product.id}/moderation`,
                    {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            status: nextStatus,
                            reason: nextStatus === 'rejected' ? reason ?? '' : null,
                        }),
                    },
                );

                let result: unknown = null;
                try {
                    result = await response.json();
                } catch {
                    result = null;
                }

                if (!response.ok) {
                    const message =
                        getResponseError(result) ??
                        'Не удалось обновить статус модерации.';
                    setModerationError(message);
                    return;
                }

                const data = result as {
                    moderationStatus: 'approved' | 'rejected';
                    moderationReason: string | null;
                    moderatedAt: string;
                    moderatedByName: string | null;
                    publishedAt: string | null;
                    statusCounts?: AdminProductStatusCounts;
                };

                if (data.statusCounts) {
                    setStatusCounts(data.statusCounts);
                }

                const updatedProduct: AdminProductGridItem = {
                    ...product,
                    moderationStatus: data.moderationStatus,
                    moderationReason: data.moderationReason,
                    moderatedAt: data.moderatedAt,
                    moderatedByName: data.moderatedByName,
                    publishedAt: data.publishedAt,
                };

                if (
                    status !== 'all' &&
                    status !== data.moderationStatus
                ) {
                    setItems((prev) =>
                        prev.filter((item) => item.id !== product.id),
                    );
                } else {
                    setItems((prev) =>
                        prev.map((item) =>
                            item.id === product.id ? updatedProduct : item,
                        ),
                    );
                }

                setSelectedProduct((prev) =>
                    prev && prev.id === product.id ? null : prev,
                );
                setModalRejectMode(false);
                router.refresh();
            } catch {
                setModerationError(
                    'Не удалось обновить статус модерации. Попробуйте ещё раз.',
                );
            } finally {
                setIsModerating(false);
            }
        },
        [isModerating, router, status],
    );

    const handleToggleHidden = useCallback(
        async (product: AdminProductGridItem) => {
            if (togglingHiddenId === product.id) return;

            setTogglingHiddenId(product.id);
            try {
                const nextHidden = !product.isHidden;
                const result = await setProductHidden(product.id, nextHidden);
                if (result.success) {
                    const updatedProduct: AdminProductGridItem = {
                        ...product,
                        isHidden: result.isHidden,
                        hiddenAt: result.isHidden
                            ? new Date().toISOString()
                            : null,
                    };

                    const shouldRemove =
                        (visibility === 'visible' && result.isHidden) ||
                        (visibility === 'hidden' && !result.isHidden);

                    if (shouldRemove) {
                        setItems((prev) =>
                            prev.filter((item) => item.id !== product.id),
                        );
                    } else {
                        setItems((prev) =>
                            prev.map((item) =>
                                item.id === product.id ? updatedProduct : item,
                            ),
                        );
                    }

                    setSelectedProduct((prev) =>
                        prev && prev.id === product.id ? updatedProduct : prev,
                    );
                    router.refresh();
                }
            } finally {
                setTogglingHiddenId((current) =>
                    current === product.id ? null : current,
                );
            }
        },
        [router, togglingHiddenId, visibility],
    );

    const handleRequestDelete = useCallback((product: AdminProductGridItem) => {
        setDeleteError(undefined);
        setDeleteTarget(product);
    }, []);

    const handleConfirmDelete = useCallback(async () => {
        if (!deleteTarget || isDeleting) return;

        setIsDeleting(true);
        setDeleteError(undefined);

        try {
            const result = await deleteProduct(deleteTarget.id);
            if (result.success) {
                const deletedId = deleteTarget.id;
                const deletedStatus = deleteTarget.moderationStatus;

                setItems((prev) =>
                    prev.filter((item) => item.id !== deletedId),
                );
                setStatusCounts((prev) => {
                    if (!prev) return prev;
                    return {
                        all: Math.max(0, prev.all - 1),
                        pending:
                            deletedStatus === 'pending'
                                ? Math.max(0, prev.pending - 1)
                                : prev.pending,
                        approved:
                            deletedStatus === 'approved'
                                ? Math.max(0, prev.approved - 1)
                                : prev.approved,
                        rejected:
                            deletedStatus === 'rejected'
                                ? Math.max(0, prev.rejected - 1)
                                : prev.rejected,
                    };
                });
                setSelectedProduct((prev) =>
                    prev && prev.id === deletedId ? null : prev,
                );
                setDeleteTarget(null);
                router.refresh();
                return;
            }

            const errorMessages = {
                unauthorized: 'Требуется авторизация.',
                invalid_input: 'Некорректный товар.',
                not_found: 'Товар уже удалён или недоступен.',
                server_error: 'Не удалось удалить товар. Попробуйте ещё раз.',
            } as const;
            setDeleteError(errorMessages[result.error]);
        } catch {
            setDeleteError('Не удалось удалить товар. Попробуйте ещё раз.');
        } finally {
            setIsDeleting(false);
        }
    }, [deleteTarget, isDeleting, router]);

    const buildMenuItems = (
        product: AdminProductGridItem,
    ): ProductTileMenuItem[] => {
        const menuItems: ProductTileMenuItem[] = [
            {
                id: 'inspect',
                label: 'Подробнее',
                onClick: () => handleOpenProductModal(product, false),
            },
        ];

        if (product.moderationStatus !== 'approved') {
            menuItems.push({
                id: 'approve',
                label: 'Одобрить',
                variant: 'positive',
                disabled: isModerating,
                onClick: () => void handleModerate(product, 'approved'),
            });
        }

        if (product.moderationStatus !== 'rejected') {
            menuItems.push({
                id: 'reject',
                label: 'Отклонить',
                variant: 'danger',
                disabled: isModerating,
                onClick: () => handleOpenProductModal(product, true),
            });
        }

        menuItems.push(
            {
                id: 'toggle-hidden',
                label: product.isHidden ? 'Показать' : 'Скрыть',
                disabled: togglingHiddenId === product.id,
                onClick: () => void handleToggleHidden(product),
            },
            {
                id: 'open-site',
                label: 'Открыть на сайте',
                onClick: () => {
                    window.open(
                        `/product/${product.id}`,
                        '_blank',
                        'noopener,noreferrer',
                    );
                },
            },
            {
                id: 'delete',
                label: 'Удалить',
                variant: 'danger',
                onClick: () => handleRequestDelete(product),
            },
        );

        return menuItems;
    };

    return (
        <div className={styles.wrapper}>
            <div
                className={styles.tabsBar}
                role="tablist"
                aria-label="Статус модерации товаров"
            >
                {STATUS_TABS.map((tab) => {
                    const isActive = status === tab.value;
                    const count = statusCounts ? statusCounts[tab.value] : null;

                    return (
                        <button
                            key={tab.value}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            className={cn(
                                styles.tab,
                                isActive && styles.tab_active,
                            )}
                            onClick={() => handleStatusTabChange(tab.value)}
                        >
                            <span>{tab.label}</span>
                            {count !== null && (
                                <span
                                    className={cn(
                                        styles.tabCount,
                                        tab.isHighlight &&
                                            count > 0 &&
                                            !isActive &&
                                            styles.tabCount_pending,
                                        isActive && styles.tabCount_active,
                                    )}
                                >
                                    {numberFormat.format(count)}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            <AdminProductsFilters
                categories={categories}
                search={searchInput}
                seller={
                    seller === DEFAULT_ADMIN_PRODUCTS_SELLER ? null : seller
                }
                selectedSeller={selectedSeller}
                category={category}
                condition={condition}
                visibility={visibility}
                sort={sort}
                onSearchChange={handleSearchChange}
                onSellerChange={handleSellerChange}
                onCategoryChange={handleCategoryChange}
                onConditionChange={handleConditionChange}
                onVisibilityChange={handleVisibilityChange}
                onSortChange={handleSortChange}
                onReset={handleReset}
            />

            <div className={styles.gridSection} aria-busy={isFiltering || isLoadingMore}>
                {items.length > 0 && (
                    <div
                        className={cn(
                            styles.productGrid,
                            isFiltering && styles.productGrid_loading,
                        )}
                    >
                        {items.map((item) => (
                            <ProductTile
                                key={item.id}
                                id={item.id}
                                title={item.title}
                                price={item.price}
                                condition={item.condition}
                                imagesUrl={item.imagesUrl}
                                moderationStatus={item.moderationStatus}
                                showApprovedBadge
                                isHidden={item.isHidden}
                                seller={item.seller}
                                createdAt={item.createdAt}
                                isFavorite={false}
                                isAuthenticated={false}
                                hideFavorite
                                onCardClick={() =>
                                    handleOpenProductModal(item, false)
                                }
                                menuItems={buildMenuItems(item)}
                            />
                        ))}
                    </div>
                )}

                {error ? (
                    <div className={styles.loadState} role="alert">
                        <span>{error}</span>
                        <button
                            type="button"
                            className={styles.retryButton}
                            onClick={handleRetry}
                        >
                            Повторить
                        </button>
                    </div>
                ) : isLoadingMore || isFiltering ? (
                    <div
                        className={styles.loadState}
                        role="status"
                        aria-live="polite"
                    >
                        Загружаем товары…
                    </div>
                ) : hasMore ? (
                    <div
                        ref={sentinelRef}
                        className={styles.loadSentinel}
                        aria-hidden="true"
                    />
                ) : items.length === 0 ? (
                    <div className={styles.emptyState} role="status">
                        Товары не найдены
                    </div>
                ) : hasLoadedMore ? (
                    <div className={styles.loadState} role="status">
                        Показаны все товары
                    </div>
                ) : null}
            </div>

            <AdminProductModerationModal
                key={`${selectedProduct?.id ?? 'none'}-${modalRejectMode ? 'reject' : 'view'}`}
                open={selectedProduct !== null}
                product={selectedProduct}
                initialRejectMode={modalRejectMode}
                isModerating={isModerating}
                moderationError={moderationError}
                onClose={() => {
                    setSelectedProduct(null);
                    setModalRejectMode(false);
                    setModerationError(null);
                }}
                onApprove={(product) => void handleModerate(product, 'approved')}
                onReject={(product, reason) =>
                    void handleModerate(product, 'rejected', reason)
                }
                onRequestDelete={handleRequestDelete}
            />

            <PopupConfirmDeleteProduct
                open={deleteTarget !== null}
                setOpen={(nextOpen) => {
                    if (!nextOpen && !isDeleting) {
                        setDeleteTarget(null);
                        setDeleteError(undefined);
                    }
                }}
                productTitle={deleteTarget?.title ?? ''}
                onConfirm={() => void handleConfirmDelete()}
                isLoading={isDeleting}
                error={deleteError}
            />
        </div>
    );
}
