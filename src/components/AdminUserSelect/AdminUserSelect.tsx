"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import cn from "clsx";
import ComboboxSelect, {
    type ComboboxSelectClassNames,
} from "@/components/ui/ComboboxSelect/ComboboxSelect";
import {
    DEFAULT_USER_NAME,
    normalizeAdminUsersSearch,
    type AdminUserGridItem,
    type AdminUsersPage,
} from "@/types/admin-users";
import CheckmarkIcon from "../../../public/icons/checkmark.svg";
import UsersIcon from "../../../public/icons/users.svg";
import styles from "./AdminUserSelect.module.scss";

const SEARCH_DEBOUNCE_MS = 300;
const REQUEST_TIMEOUT_MS = 5_000;
const MAX_AUTOMATIC_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 400;

const AVATAR_TONES = [
    styles.avatar_blue,
    styles.avatar_green,
    styles.avatar_slate,
    styles.avatar_amber,
    styles.avatar_purple,
] as const;

class UsersLoadError extends Error {
    constructor(
        message: string,
        readonly retryable = false,
    ) {
        super(message);
        this.name = "UsersLoadError";
    }
}

function isRetryableStatus(status: number): boolean {
    return status === 408 || status === 429 || status >= 500;
}

function isAdminUsersPage(value: unknown): value is AdminUsersPage {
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

function getInitials(name: string): string {
    const cleaned = name.trim();
    if (!cleaned || cleaned === DEFAULT_USER_NAME) {
        return "??";
    }

    const parts = cleaned.split(/[\s._-]+/).filter(Boolean);
    if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }

    return cleaned.slice(0, 2).toUpperCase();
}

function getAvatarToneClass(id: string): string {
    let hash = 0;
    for (let i = 0; i < id.length; i += 1) {
        hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
    }
    return AVATAR_TONES[hash % AVATAR_TONES.length];
}

function formatShortUuid(id: string): string {
    return id.length > 8 ? id.slice(0, 8) : id;
}

function formatUserMeta(user: AdminUserGridItem): string {
    const shortId = formatShortUuid(user.id);
    if (user.telegramId) {
        return `TG ${user.telegramId} · ${shortId}`;
    }
    return `ID ${shortId}`;
}

function UserAvatar({
    user,
    size,
}: {
    user: AdminUserGridItem;
    size: "sm" | "md";
}) {
    const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
    const showPhoto = Boolean(user.photoUrl) && failedPhotoUrl !== user.photoUrl;

    if (showPhoto && user.photoUrl) {
        return (
            <span
                className={cn(
                    styles.avatar,
                    size === "sm" ? styles.avatar_sm : styles.avatar_md,
                )}
            >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={user.photoUrl}
                    alt=""
                    className={styles.avatarImage}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedPhotoUrl(user.photoUrl ?? null)}
                />
            </span>
        );
    }

    return (
        <span
            className={cn(
                styles.avatar,
                size === "sm" ? styles.avatar_sm : styles.avatar_md,
                getAvatarToneClass(user.id),
            )}
            aria-hidden="true"
        >
            {getInitials(user.name)}
        </span>
    );
}

export interface AdminUserSelectProps {
    value: string | null;
    onChange: (userId: string | null, user: AdminUserGridItem | null) => void;
    selectedUser?: AdminUserGridItem | null;
    placeholder?: string;
    allOptionLabel?: string;
    searchPlaceholder?: string;
    disabled?: boolean;
    className?: string;
    classNames?: ComboboxSelectClassNames;
    "aria-label"?: string;
}

export default function AdminUserSelect({
    value,
    onChange,
    selectedUser: selectedUserProp,
    placeholder = "Все пользователи",
    allOptionLabel = "Все пользователи",
    searchPlaceholder = "Поиск по имени, ID или Telegram...",
    disabled = false,
    className,
    classNames,
    "aria-label": ariaLabel = "Фильтр по пользователю",
}: AdminUserSelectProps) {
    const [open, setOpen] = useState(false);
    const [searchValue, setSearchValue] = useState("");
    const [items, setItems] = useState<AdminUserGridItem[]>([]);
    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [cachedSelectedUser, setCachedSelectedUser] =
        useState<AdminUserGridItem | null>(null);

    const mountedRef = useRef(false);
    const activeControllerRef = useRef<AbortController | null>(null);
    const loadingMoreRef = useRef(false);
    const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const appliedSearchRef = useRef<string | null>(null);
    const lastFailedAppendRef = useRef(false);
    const initialPageCacheRef = useRef<AdminUsersPage | null>(null);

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

    const clearPendingSearch = useCallback(() => {
        if (searchTimerRef.current) {
            clearTimeout(searchTimerRef.current);
            searchTimerRef.current = null;
        }
    }, []);

    const fetchUsersPage = useCallback(
        async (search: string, cursor: string | null, append: boolean) => {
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
                appliedSearchRef.current = search;
                setIsLoadingMore(false);
                setIsLoading(true);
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
                    controller.signal.addEventListener("abort", abortRequest, {
                        once: true,
                    });

                    let timedOut = false;
                    const timeout = setTimeout(() => {
                        timedOut = true;
                        requestController.abort();
                    }, REQUEST_TIMEOUT_MS);

                    try {
                        const url = new URL(
                            "/api/admin/users",
                            window.location.origin,
                        );
                        url.searchParams.set("sort", "name_asc");
                        if (search) {
                            url.searchParams.set("search", search);
                        }
                        if (cursor) {
                            url.searchParams.set("cursor", cursor);
                        }

                        const response = await fetch(url, {
                            signal: requestController.signal,
                        });
                        let result: unknown;

                        try {
                            result = await response.json();
                        } catch {
                            throw new UsersLoadError(
                                response.ok
                                    ? "Сервер вернул некорректный список пользователей."
                                    : "Не удалось загрузить пользователей.",
                                !response.ok &&
                                    isRetryableStatus(response.status),
                            );
                        }

                        if (!response.ok) {
                            throw new UsersLoadError(
                                getResponseError(result) ??
                                    "Не удалось загрузить пользователей.",
                                isRetryableStatus(response.status),
                            );
                        }

                        if (!isAdminUsersPage(result)) {
                            throw new UsersLoadError(
                                "Сервер вернул некорректный список пользователей.",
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
                        } else {
                            setItems(result.items);
                            if (search === "") {
                                initialPageCacheRef.current = result;
                            }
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
                            (loadError instanceof UsersLoadError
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
                        }
                        setError(
                            timedOut
                                ? "Превышено время ожидания загрузки."
                                : loadError instanceof UsersLoadError
                                  ? loadError.message
                                  : "Не удалось загрузить пользователей.",
                        );
                        return;
                    } finally {
                        clearTimeout(timeout);
                        controller.signal.removeEventListener(
                            "abort",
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
                        setIsLoading(false);
                    }
                }
            }
        },
        [],
    );

    const handleOpenChange = useCallback(
        (nextOpen: boolean) => {
            setOpen(nextOpen);

            if (!nextOpen) {
                clearPendingSearch();
                activeControllerRef.current?.abort();
                setSearchValue("");
                return;
            }

            const cached = initialPageCacheRef.current;
            if (cached && appliedSearchRef.current !== "") {
                appliedSearchRef.current = "";
                setItems(cached.items);
                setNextCursor(cached.nextCursor);
                setHasMore(cached.hasMore);
                setError(null);
                setIsLoading(false);
                return;
            }

            if (appliedSearchRef.current === null || error !== null) {
                void fetchUsersPage("", null, false);
            }
        },
        [clearPendingSearch, error, fetchUsersPage],
    );

    const handleSearchChange = useCallback(
        (nextSearch: string) => {
            setSearchValue(nextSearch);
            clearPendingSearch();

            if (!open) {
                return;
            }

            const normalized = normalizeAdminUsersSearch(nextSearch);

            if (normalized === "" && initialPageCacheRef.current) {
                activeControllerRef.current?.abort();
                appliedSearchRef.current = "";
                setItems(initialPageCacheRef.current.items);
                setNextCursor(initialPageCacheRef.current.nextCursor);
                setHasMore(initialPageCacheRef.current.hasMore);
                setError(null);
                setIsLoading(false);
                return;
            }

            searchTimerRef.current = setTimeout(() => {
                searchTimerRef.current = null;
                if (normalized === appliedSearchRef.current && error === null) {
                    return;
                }
                void fetchUsersPage(normalized, null, false);
            }, SEARCH_DEBOUNCE_MS);
        },
        [clearPendingSearch, error, fetchUsersPage, open],
    );

    const handleLoadMore = useCallback(() => {
        if (
            !hasMore ||
            !nextCursor ||
            loadingMoreRef.current ||
            isLoading
        ) {
            return;
        }
        void fetchUsersPage(appliedSearchRef.current ?? "", nextCursor, true);
    }, [fetchUsersPage, hasMore, isLoading, nextCursor]);

    const handleRetry = useCallback(() => {
        if (lastFailedAppendRef.current && nextCursor) {
            void fetchUsersPage(
                appliedSearchRef.current ?? "",
                nextCursor,
                true,
            );
            return;
        }
        void fetchUsersPage(normalizeAdminUsersSearch(searchValue), null, false);
    }, [fetchUsersPage, nextCursor, searchValue]);

    const handleChange = useCallback(
        (nextId: string | null, nextUser: AdminUserGridItem | null) => {
            setCachedSelectedUser(nextUser);
            onChange(nextId, nextUser);
        },
        [onChange],
    );

    const resolvedSelectedUser =
        value === null
            ? null
            : selectedUserProp && selectedUserProp.id === value
              ? selectedUserProp
              : cachedSelectedUser && cachedSelectedUser.id === value
                ? cachedSelectedUser
                : items.find((item) => item.id === value) ?? null;

    const getItemValue = useCallback((user: AdminUserGridItem) => user.id, []);

    const renderTriggerValue = useCallback(
        (selected: AdminUserGridItem | null, currentValue: string | null) => {
            if (!currentValue) {
                return (
                    <>
                        <UsersIcon
                            className={styles.triggerUsersIcon}
                            aria-hidden="true"
                        />
                        <span className={styles.triggerPlaceholder}>
                            {placeholder}
                        </span>
                    </>
                );
            }

            if (!selected) {
                return (
                    <span className={styles.triggerName}>
                        ID {formatShortUuid(currentValue)}
                    </span>
                );
            }

            return (
                <>
                    <UserAvatar user={selected} size="sm" />
                    <span className={styles.triggerName}>{selected.name}</span>
                </>
            );
        },
        [placeholder],
    );

    const renderItem = useCallback(
        (user: AdminUserGridItem, { selected }: { selected: boolean }) => (
            <div className={styles.optionRow}>
                <UserAvatar user={user} size="md" />
                <div className={styles.optionInfo}>
                    <span
                        className={cn(
                            styles.optionName,
                            selected && styles.optionName_selected,
                        )}
                    >
                        {user.name}
                    </span>
                    <span className={styles.optionMeta}>
                        {formatUserMeta(user)}
                    </span>
                </div>
                <div className={styles.optionRight}>
                    <span
                        className={cn(
                            styles.countBadge,
                            selected && styles.countBadge_selected,
                        )}
                    >
                        {user.productsCount} тов.
                    </span>
                    {selected && (
                        <CheckmarkIcon
                            className={styles.checkIcon}
                            aria-hidden="true"
                        />
                    )}
                </div>
            </div>
        ),
        [],
    );

    return (
        <ComboboxSelect
            items={items}
            getItemValue={getItemValue}
            value={value}
            onChange={handleChange}
            selectedItem={resolvedSelectedUser}
            searchValue={searchValue}
            onSearchChange={handleSearchChange}
            open={open}
            onOpenChange={handleOpenChange}
            resetValueOnHide
            placeholder={placeholder}
            searchPlaceholder={searchPlaceholder}
            allOptionLabel={allOptionLabel}
            allOptionIcon={<UsersIcon />}
            showAllOption
            clearable
            clearAriaLabel="Сбросить фильтр по пользователю"
            clearSearchAriaLabel="Очистить поиск пользователей"
            renderTriggerValue={renderTriggerValue}
            renderItem={renderItem}
            isLoading={isLoading}
            isLoadingMore={isLoadingMore}
            hasMore={hasMore}
            onLoadMore={handleLoadMore}
            loadingSkeletonCount={3}
            emptyTitle="Пользователи не найдены"
            emptyDescription="Попробуйте изменить имя, ID или Telegram"
            error={error}
            onRetry={handleRetry}
            disabled={disabled}
            className={className}
            classNames={classNames}
            aria-label={ariaLabel}
        />
    );
}
