'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
    canViewRoleManagementTab,
    DEFAULT_ADMIN_USERS_RESTRICTION,
    DEFAULT_ADMIN_USERS_ROLE,
    DEFAULT_ADMIN_USERS_SORT,
    isAdminUsersRestrictionFilter,
    isAdminUsersRoleFilter,
    isAdminUsersSort,
    normalizeAdminUsersSearch,
    type AdminCurrentActor,
    type AdminUserGridItem,
    type AdminUserRole,
    type AdminUsersPage,
    type AdminUsersRestrictionFilter,
    type AdminUsersRoleFilter,
    type AdminUsersSort,
} from '@/types/admin-users';
import AdminUserCard, {
    type AdminUserCardTab,
} from '@/components/AdminUserCard/AdminUserCard';
import AdminUserGrid, {
    type AdminUserAction,
} from './AdminUserGrid/AdminUserGrid';
import AdminUsersFilters from './AdminUsersFilters/AdminUsersFilters';
import styles from './AdminUsersTable.module.scss';

const SEARCH_DEBOUNCE_MS = 350;
const REQUEST_TIMEOUT_MS = 5_000;
const MAX_AUTOMATIC_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 400;

interface QueryState {
    search: string;
    restriction: AdminUsersRestrictionFilter;
    role: AdminUsersRoleFilter;
    sort: AdminUsersSort;
}

class UsersLoadError extends Error {
    constructor(
        message: string,
        readonly retryable = false,
    ) {
        super(message);
        this.name = 'UsersLoadError';
    }
}

function isRetryableStatus(status: number): boolean {
    return status === 408 || status === 429 || status >= 500;
}

function isAdminUsersPage(value: unknown): value is AdminUsersPage {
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

function syncRestrictionSearchParam(
    nextRestriction: AdminUsersRestrictionFilter,
) {
    if (typeof window === 'undefined') {
        return;
    }

    const url = new URL(window.location.href);
    if (nextRestriction === DEFAULT_ADMIN_USERS_RESTRICTION) {
        url.searchParams.delete('restriction');
    } else {
        url.searchParams.set('restriction', nextRestriction);
    }

    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
        window.history.replaceState(window.history.state, '', nextUrl);
    }
}

export interface AdminUsersTableProps {
    initialPage: AdminUsersPage | null;
    currentActor?: AdminCurrentActor | null;
    initialRestriction?: AdminUsersRestrictionFilter;
    isInitialLoading?: boolean;
}

export default function AdminUsersTable({
    initialPage,
    currentActor = null,
    initialRestriction = DEFAULT_ADMIN_USERS_RESTRICTION,
    isInitialLoading = false,
}: AdminUsersTableProps) {
    const [items, setItems] = useState<AdminUserGridItem[]>(
        initialPage?.items ?? [],
    );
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
            ? 'Не удалось загрузить пользователей. Попробуйте ещё раз.'
            : null,
    );

    const [searchInput, setSearchInput] = useState('');
    const [restriction, setRestriction] = useState<AdminUsersRestrictionFilter>(
        initialRestriction,
    );
    const [role, setRole] = useState<AdminUsersRoleFilter>(
        DEFAULT_ADMIN_USERS_ROLE,
    );
    const [sort, setSort] = useState<AdminUsersSort>(DEFAULT_ADMIN_USERS_SORT);
    const [selectedUser, setSelectedUser] = useState<AdminUserGridItem | null>(
        null,
    );
    const [selectedUserTab, setSelectedUserTab] =
        useState<AdminUserCardTab>('general');

    const mountedRef = useRef(false);
    const loadingMoreRef = useRef(false);
    const activeControllerRef = useRef<AbortController | null>(null);
    const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const appliedQueryRef = useRef<QueryState>({
        search: '',
        restriction: initialRestriction,
        role: DEFAULT_ADMIN_USERS_ROLE,
        sort: DEFAULT_ADMIN_USERS_SORT,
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
                            '/api/admin/users',
                            window.location.origin,
                        );
                        if (query.search) {
                            url.searchParams.set('search', query.search);
                        }
                        if (
                            query.restriction !==
                            DEFAULT_ADMIN_USERS_RESTRICTION
                        ) {
                            url.searchParams.set(
                                'restriction',
                                query.restriction,
                            );
                        }
                        if (query.role !== DEFAULT_ADMIN_USERS_ROLE) {
                            url.searchParams.set('role', query.role);
                        }
                        if (query.sort !== DEFAULT_ADMIN_USERS_SORT) {
                            url.searchParams.set('sort', query.sort);
                        }
                        if (cursor) {
                            url.searchParams.set('cursor', cursor);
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
                                    ? 'Сервер вернул некорректный список пользователей.'
                                    : 'Не удалось загрузить пользователей. Попробуйте ещё раз.',
                                !response.ok &&
                                    isRetryableStatus(response.status),
                            );
                        }

                        if (!response.ok) {
                            throw new UsersLoadError(
                                getResponseError(result) ??
                                    'Не удалось загрузить пользователей. Попробуйте ещё раз.',
                                isRetryableStatus(response.status),
                            );
                        }

                        if (!isAdminUsersPage(result)) {
                            throw new UsersLoadError(
                                'Сервер вернул некорректный список пользователей.',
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
                            // Не показываем устаревший список под новыми фильтрами.
                            setItems([]);
                            setNextCursor(null);
                            setHasMore(false);
                            setHasLoadedMore(false);
                        }
                        setError(
                            timedOut
                                ? 'Не удалось загрузить пользователей: превышено время ожидания.'
                                : loadError instanceof UsersLoadError
                                  ? loadError.message
                                  : 'Не удалось загрузить пользователей. Попробуйте ещё раз.',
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

    const handleSearchChange = (value: string) => {
        setSearchInput(value);
        clearPendingSearch();

        const normalized = normalizeAdminUsersSearch(value);
        searchTimerRef.current = setTimeout(() => {
            searchTimerRef.current = null;
            if (normalized === appliedQueryRef.current.search) {
                return;
            }
            void fetchPage(
                { search: normalized, restriction, role, sort },
                null,
                false,
            );
        }, SEARCH_DEBOUNCE_MS);
    };

    const handleRestrictionChange = (value: string) => {
        if (!isAdminUsersRestrictionFilter(value) || value === restriction) {
            return;
        }
        clearPendingSearch();
        setRestriction(value);
        syncRestrictionSearchParam(value);
        void fetchPage(
            {
                search: normalizeAdminUsersSearch(searchInput),
                restriction: value,
                role,
                sort,
            },
            null,
            false,
        );
    };

    const handleRoleChange = (value: string) => {
        if (!isAdminUsersRoleFilter(value) || value === role) {
            return;
        }
        clearPendingSearch();
        setRole(value);
        void fetchPage(
            {
                search: normalizeAdminUsersSearch(searchInput),
                restriction,
                role: value,
                sort,
            },
            null,
            false,
        );
    };

    const handleSortChange = (value: string) => {
        if (!isAdminUsersSort(value) || value === sort) {
            return;
        }
        clearPendingSearch();
        setSort(value);
        void fetchPage(
            {
                search: normalizeAdminUsersSearch(searchInput),
                restriction,
                role,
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
            restriction === DEFAULT_ADMIN_USERS_RESTRICTION &&
            role === DEFAULT_ADMIN_USERS_ROLE &&
            sort === DEFAULT_ADMIN_USERS_SORT &&
            appliedQueryRef.current.search === '' &&
            appliedQueryRef.current.restriction ===
                DEFAULT_ADMIN_USERS_RESTRICTION &&
            appliedQueryRef.current.role === DEFAULT_ADMIN_USERS_ROLE &&
            appliedQueryRef.current.sort === DEFAULT_ADMIN_USERS_SORT &&
            error === null;

        setSearchInput('');
        setRestriction(DEFAULT_ADMIN_USERS_RESTRICTION);
        setRole(DEFAULT_ADMIN_USERS_ROLE);
        setSort(DEFAULT_ADMIN_USERS_SORT);
        syncRestrictionSearchParam(DEFAULT_ADMIN_USERS_RESTRICTION);

        if (isAlreadyDefault) {
            return;
        }

        void fetchPage(
            {
                search: '',
                restriction: DEFAULT_ADMIN_USERS_RESTRICTION,
                role: DEFAULT_ADMIN_USERS_ROLE,
                sort: DEFAULT_ADMIN_USERS_SORT,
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
                search: normalizeAdminUsersSearch(searchInput),
                restriction,
                role,
                sort,
            },
            null,
            false,
        );
    }, [fetchPage, nextCursor, restriction, role, searchInput, sort]);

    const handleRowClick = useCallback((user: AdminUserGridItem) => {
        setSelectedUserTab('general');
        setSelectedUser(user);
    }, []);

    const canSeeRoleTab = currentActor
        ? canViewRoleManagementTab(currentActor.role)
        : false;

    const handleUserAction = useCallback(
        (action: AdminUserAction, user: AdminUserGridItem) => {
            if (action === 'profile') {
                setSelectedUserTab('general');
                setSelectedUser(user);
            } else if (action === 'changeRole' && canSeeRoleTab) {
                setSelectedUserTab('role');
                setSelectedUser(user);
            } else if (action === 'restrictions') {
                setSelectedUserTab('restrictions');
                setSelectedUser(user);
            }
        },
        [canSeeRoleTab],
    );

    const handleCloseUserCard = useCallback(() => {
        setSelectedUser(null);
    }, []);

    const handleRestrictionsChange = useCallback(
        (userId: string, hasActiveRestrictions: boolean) => {
            setItems((prev) =>
                prev.map((item) =>
                    item.id === userId
                        ? { ...item, hasActiveRestrictions }
                        : item,
                ),
            );
            setSelectedUser((prev) =>
                prev && prev.id === userId
                    ? { ...prev, hasActiveRestrictions }
                    : prev,
            );

            if (
                appliedQueryRef.current.restriction !==
                DEFAULT_ADMIN_USERS_RESTRICTION
            ) {
                void fetchPage(appliedQueryRef.current, null, false);
            }
        },
        [fetchPage],
    );

    const handleUserRoleChange = useCallback(
        (userId: string, nextRole: AdminUserRole) => {
            setItems((prev) =>
                prev.map((item) =>
                    item.id === userId ? { ...item, role: nextRole } : item,
                ),
            );
            setSelectedUser((prev) =>
                prev && prev.id === userId ? { ...prev, role: nextRole } : prev,
            );

            if (appliedQueryRef.current.role !== DEFAULT_ADMIN_USERS_ROLE) {
                void fetchPage(appliedQueryRef.current, null, false);
            }
        },
        [fetchPage],
    );

    return (
        <div className={styles.tableWrapper}>
            <AdminUsersFilters
                search={searchInput}
                restriction={restriction}
                role={role}
                sort={sort}
                onSearchChange={handleSearchChange}
                onRestrictionChange={handleRestrictionChange}
                onRoleChange={handleRoleChange}
                onSortChange={handleSortChange}
                onReset={handleReset}
            />
            <AdminUserGrid
                users={items}
                hasMore={hasMore}
                isLoading={isLoadingMore}
                isFiltering={isFiltering}
                hasLoadedMore={hasLoadedMore}
                error={error}
                canManageRoles={canSeeRoleTab}
                onLoadMore={handleLoadMore}
                onRetry={handleRetry}
                onRowClick={handleRowClick}
                onAction={handleUserAction}
            />
            <AdminUserCard
                open={selectedUser !== null}
                onClose={handleCloseUserCard}
                user={selectedUser}
                currentActor={currentActor}
                initialTab={selectedUserTab}
                onRestrictionsChange={handleRestrictionsChange}
                onRoleChange={handleUserRoleChange}
            />
        </div>
    );
}
