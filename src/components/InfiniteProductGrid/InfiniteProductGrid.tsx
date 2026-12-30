"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import cn from "clsx";
import { deleteProduct, setProductHidden } from "@/actions/products";
import ProductTile, { type ProductTileProps } from "../ProductTile/ProductTile";
import type { ProductTileMenuItem } from "../ProductTileMenu/ProductTileMenu";
import PopupConfirmDeleteProduct from "../PopupConfirmDeleteProduct/PopupConfirmDeleteProduct";
import type { ProductPage } from "@/types/product-catalog";
import styles from "./InfiniteProductGrid.module.scss";

const MAX_AUTOMATIC_RETRIES = 3;
const REQUEST_TIMEOUT_MS = 1_000;
const RETRY_BASE_DELAY_MS = 500;

class ProductLoadError extends Error {
    constructor(
        message: string,
        readonly retryable = false,
    ) {
        super(message);
        this.name = "ProductLoadError";
    }
}

function isRetryableStatus(status: number): boolean {
    return status === 408 || status === 429 || status >= 500;
}

function isProductPage(value: unknown): value is ProductPage {
    return (
        typeof value === "object" &&
        value !== null &&
        "items" in value &&
        Array.isArray(value.items) &&
        "nextCursor" in value &&
        (typeof value.nextCursor === "string" || value.nextCursor === null) &&
        "hasMore" in value &&
        typeof value.hasMore === "boolean"
    );
}

function getResponseError(value: unknown): string | undefined {
    if (
        typeof value === "object" &&
        value !== null &&
        "error" in value &&
        typeof value.error === "string"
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
            signal.removeEventListener("abort", onAbort);
            resolve(shouldContinue);
        }

        function onAbort() {
            finish(false);
        }

        signal.addEventListener("abort", onAbort, { once: true });
        if (signal.aborted) {
            finish(false);
        }
    });
}

export interface InfiniteProductGridProps {
    className?: string;
    initialPage: ProductPage;
    isAuthenticated: boolean;
    productsUrl?: string;
    enableOwnerActions?: boolean;
}

export default function InfiniteProductGrid({
    className,
    initialPage,
    isAuthenticated,
    productsUrl = "/api/products",
    enableOwnerActions = false,
}: InfiniteProductGridProps) {
    const router = useRouter();
    const [items, setItems] = useState(initialPage.items);
    const [nextCursor, setNextCursor] = useState(initialPage.nextCursor);
    const [hasMore, setHasMore] = useState(initialPage.hasMore);
    const [hasLoadedMore, setHasLoadedMore] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [togglingHiddenId, setTogglingHiddenId] = useState<string | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<ProductTileProps | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | undefined>(undefined);
    const sentinelRef = useRef<HTMLDivElement | null>(null);
    const loadingRef = useRef(false);
    const mountedRef = useRef(false);
    const loadControllerRef = useRef<AbortController | null>(null);
    const requestControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        mountedRef.current = true;

        return () => {
            mountedRef.current = false;
            loadControllerRef.current?.abort();
            requestControllerRef.current?.abort();
        };
    }, []);

    const loadMore = useCallback(async () => {
        if (!hasMore || !nextCursor || loadingRef.current) {
            return;
        }

        const loadController = new AbortController();
        loadControllerRef.current = loadController;
        loadingRef.current = true;
        setIsLoading(true);
        setError(null);

        try {
            for (
                let retry = 0;
                retry <= MAX_AUTOMATIC_RETRIES;
                retry += 1
            ) {
                if (loadController.signal.aborted || !mountedRef.current) {
                    return;
                }

                const requestController = new AbortController();
                requestControllerRef.current = requestController;
                const abortRequest = () => requestController.abort();
                loadController.signal.addEventListener("abort", abortRequest, {
                    once: true,
                });
                let timedOut = false;
                const timeout = setTimeout(() => {
                    timedOut = true;
                    requestController.abort();
                }, REQUEST_TIMEOUT_MS);

                try {
                    const url = new URL(productsUrl, window.location.origin);
                    url.searchParams.set("cursor", nextCursor);

                    const response = await fetch(url, {
                        signal: requestController.signal,
                    });
                    let result: unknown;

                    try {
                        result = await response.json();
                    } catch {
                        throw new ProductLoadError(
                            response.ok
                                ? "Сервер вернул некорректный список товаров."
                                : "Не удалось загрузить товары. Попробуйте ещё раз.",
                            !response.ok && isRetryableStatus(response.status),
                        );
                    }

                    if (!response.ok) {
                        throw new ProductLoadError(
                            getResponseError(result) ??
                                "Не удалось загрузить товары. Попробуйте ещё раз.",
                            isRetryableStatus(response.status),
                        );
                    }

                    if (!isProductPage(result)) {
                        throw new ProductLoadError(
                            "Сервер вернул некорректный список товаров.",
                        );
                    }

                    if (loadController.signal.aborted || !mountedRef.current) {
                        return;
                    }

                    setItems((currentItems) => [
                        ...currentItems,
                        ...result.items,
                    ]);
                    setNextCursor(result.nextCursor);
                    setHasMore(result.hasMore);
                    setHasLoadedMore(true);
                    return;
                } catch (loadError) {
                    if (
                        loadController.signal.aborted ||
                        !mountedRef.current
                    ) {
                        return;
                    }

                    clearTimeout(timeout);

                    const shouldRetry =
                        timedOut ||
                        (loadError instanceof ProductLoadError
                            ? loadError.retryable
                            : loadError instanceof TypeError);

                    if (shouldRetry && retry < MAX_AUTOMATIC_RETRIES) {
                        const delay = RETRY_BASE_DELAY_MS * 2 ** retry;
                        const continueRetrying = await waitForRetry(
                            delay,
                            loadController.signal,
                        );

                        if (continueRetrying) {
                            continue;
                        }

                        return;
                    }

                    setError(
                        timedOut
                            ? "Не удалось загрузить товары: превышено время ожидания."
                            : loadError instanceof ProductLoadError
                              ? loadError.message
                              : "Не удалось загрузить товары. Попробуйте ещё раз.",
                    );
                    return;
                } finally {
                    clearTimeout(timeout);
                    loadController.signal.removeEventListener(
                        "abort",
                        abortRequest,
                    );
                    if (requestControllerRef.current === requestController) {
                        requestControllerRef.current = null;
                    }
                }
            }
        } finally {
            if (loadControllerRef.current === loadController) {
                loadControllerRef.current = null;
            }
            loadingRef.current = false;
            if (mountedRef.current) {
                setIsLoading(false);
            }
        }
    }, [productsUrl, hasMore, nextCursor]);

    useEffect(() => {
        const sentinel = sentinelRef.current;

        if (!sentinel || !hasMore || isLoading || error) {
            return;
        }

        const observer = new IntersectionObserver(([entry]) => {
            if (entry?.isIntersecting) {
                void loadMore();
            }
        });

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [error, hasMore, isLoading, loadMore]);

    const handleToggleHidden = useCallback(
        async (item: ProductTileProps) => {
            if (togglingHiddenId === item.id) return;

            setTogglingHiddenId(item.id);
            try {
                const nextHidden = !item.isHidden;
                const result = await setProductHidden(item.id, nextHidden);
                if (result.success) {
                    setItems((prev) =>
                        prev.map((current) =>
                            current.id === item.id
                                ? { ...current, isHidden: result.isHidden }
                                : current,
                        ),
                    );
                    router.refresh();
                }
            } finally {
                setTogglingHiddenId((current) =>
                    current === item.id ? null : current,
                );
            }
        },
        [router, togglingHiddenId],
    );

    const handleRequestDelete = useCallback((item: ProductTileProps) => {
        setDeleteError(undefined);
        setDeleteTarget(item);
    }, []);

    const handleConfirmDelete = useCallback(async () => {
        if (!deleteTarget || isDeleting) return;

        setIsDeleting(true);
        setDeleteError(undefined);

        try {
            const result = await deleteProduct(deleteTarget.id);
            if (result.success) {
                const deletedId = deleteTarget.id;
                setItems((prev) => prev.filter((item) => item.id !== deletedId));
                setDeleteTarget(null);
                router.refresh();
                return;
            }

            const errorMessages = {
                unauthorized: "Требуется авторизация.",
                invalid_input: "Некорректный товар.",
                not_found: "Товар уже удалён или недоступен.",
                server_error: "Не удалось удалить товар. Попробуйте ещё раз.",
            } as const;
            setDeleteError(errorMessages[result.error]);
        } catch {
            setDeleteError("Не удалось удалить товар. Попробуйте ещё раз.");
        } finally {
            setIsDeleting(false);
        }
    }, [deleteTarget, isDeleting, router]);

    const buildOwnerMenuItems = (item: ProductTileProps): ProductTileMenuItem[] => [
        {
            id: "toggle-hidden",
            label: item.isHidden ? "Показать" : "Скрыть",
            disabled: togglingHiddenId === item.id,
            onClick: () => void handleToggleHidden(item),
        },
        {
            id: "edit",
            label: "Редактировать",
            onClick: () => router.push(`/product/${item.id}/edit`),
        },
        {
            id: "delete",
            label: "Удалить",
            variant: "danger",
            onClick: () => handleRequestDelete(item),
        },
    ];

    return (
        <>
            <div className={cn(styles.productGrid, className)}>
                {items.map((item) => (
                    <ProductTile
                        key={item.id}
                        {...item}
                        isAuthenticated={isAuthenticated}
                        menuItems={
                            enableOwnerActions
                                ? buildOwnerMenuItems(item)
                                : item.menuItems
                        }
                    />
                ))}
            </div>
            {error ? (
                <div className={styles.loadState} role="alert">
                    <span>{error}</span>
                    <button
                        className={styles.retryButton}
                        type="button"
                        onClick={() => void loadMore()}
                    >
                        Повторить
                    </button>
                </div>
            ) : isLoading ? (
                <div className={styles.loadState} role="status" aria-live="polite">
                    Загружаем товары…
                </div>
            ) : hasMore ? (
                <div
                    ref={sentinelRef}
                    className={styles.loadSentinel}
                    aria-hidden="true"
                />
            ) : items.length === 0 ? (
                <div className={styles.loadState} role="status">
                    Таких товаров пока нет.
                </div>
            ) : hasLoadedMore ? (
                <div className={styles.loadState} role="status">
                    Вы посмотрели все товары.
                </div>
            ) : null}
            {enableOwnerActions && (
                <PopupConfirmDeleteProduct
                    open={deleteTarget !== null}
                    setOpen={(nextOpen) => {
                        if (!nextOpen && !isDeleting) {
                            setDeleteTarget(null);
                            setDeleteError(undefined);
                        }
                    }}
                    productTitle={deleteTarget?.title ?? ""}
                    onConfirm={() => void handleConfirmDelete()}
                    isLoading={isDeleting}
                    error={deleteError}
                />
            )}
        </>
    );
}
