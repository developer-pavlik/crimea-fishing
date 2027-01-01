"use client";

import { useCallback, useEffect, useState } from "react";
import type {
    AdminUserRestrictionDuration,
    AdminUserRestrictionItem,
    AdminUserRestrictionsResponse,
    AdminUserRestrictionType,
} from "@/types/admin-users";

interface RestrictionsState {
    userId: string;
    status: "loading" | "ready" | "error";
    items: AdminUserRestrictionItem[];
    canManage: boolean;
    loadError: string | null;
}

export function getResponseError(value: unknown): string | undefined {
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

function isRestrictionsResponse(
    value: unknown,
): value is AdminUserRestrictionsResponse {
    return (
        typeof value === "object" &&
        value !== null &&
        "items" in value &&
        Array.isArray(value.items) &&
        "canManage" in value &&
        typeof value.canManage === "boolean"
    );
}

interface UseAdminUserRestrictionsOptions {
    userId: string | null;
    onRestrictionsChange?: (
        userId: string,
        hasActiveRestrictions: boolean,
    ) => void;
}

export function useAdminUserRestrictions({
    userId,
    onRestrictionsChange,
}: UseAdminUserRestrictionsOptions) {
    const [restrictionsState, setRestrictionsState] =
        useState<RestrictionsState>({
            userId: "",
            status: "loading",
            items: [],
            canManage: false,
            loadError: null,
        });
    const [actionError, setActionError] = useState<string | null>(null);
    const [submittingType, setSubmittingType] =
        useState<AdminUserRestrictionType | null>(null);
    const [revokingId, setRevokingId] = useState<string | null>(null);
    const [reloadNonce, setReloadNonce] = useState(0);

    useEffect(() => {
        if (!userId) {
            return;
        }

        const controller = new AbortController();

        const loadRestrictions = async () => {
            try {
                const response = await fetch(
                    `/api/admin/users/${encodeURIComponent(userId)}/restrictions`,
                    { signal: controller.signal },
                );

                let data: unknown;
                try {
                    data = await response.json();
                } catch {
                    data = null;
                }

                if (controller.signal.aborted) {
                    return;
                }

                if (!response.ok || !isRestrictionsResponse(data)) {
                    setRestrictionsState({
                        userId,
                        status: "error",
                        items: [],
                        canManage: false,
                        loadError:
                            getResponseError(data) ??
                            "Не удалось загрузить ограничения. Попробуйте ещё раз.",
                    });
                    return;
                }

                setRestrictionsState({
                    userId,
                    status: "ready",
                    items: data.items,
                    canManage: data.canManage,
                    loadError: null,
                });
            } catch {
                if (controller.signal.aborted) {
                    return;
                }
                setRestrictionsState({
                    userId,
                    status: "error",
                    items: [],
                    canManage: false,
                    loadError:
                        "Не удалось загрузить ограничения. Попробуйте ещё раз.",
                });
            }
        };

        void loadRestrictions();

        return () => {
            controller.abort();
        };
    }, [userId, reloadNonce]);

    const currentRestrictionsLoaded =
        userId !== null && restrictionsState.userId === userId;
    const isLoading =
        userId !== null &&
        (!currentRestrictionsLoaded || restrictionsState.status === "loading");
    const items = currentRestrictionsLoaded ? restrictionsState.items : [];
    const canManage = currentRestrictionsLoaded
        ? restrictionsState.canManage
        : false;
    const loadError = currentRestrictionsLoaded
        ? restrictionsState.loadError
        : null;
    const visibleActionError = currentRestrictionsLoaded ? actionError : null;

    const clearActionError = useCallback(() => {
        setActionError(null);
    }, []);

    const handleRetry = useCallback(() => {
        if (!userId) {
            return;
        }
        setActionError(null);
        setRestrictionsState({
            userId,
            status: "loading",
            items: [],
            canManage: false,
            loadError: null,
        });
        setReloadNonce((value) => value + 1);
    }, [userId]);

    const handleApply = useCallback(
        async ({
            type,
            duration,
            reason,
        }: {
            type: AdminUserRestrictionType;
            duration: AdminUserRestrictionDuration;
            reason: string;
        }): Promise<boolean> => {
            if (!userId) {
                return false;
            }

            setActionError(null);
            setSubmittingType(type);

            try {
                const response = await fetch(
                    `/api/admin/users/${encodeURIComponent(userId)}/restrictions`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                            type,
                            duration,
                            reason,
                        }),
                    },
                );

                let data: unknown;
                try {
                    data = await response.json();
                } catch {
                    data = null;
                }

                if (
                    !response.ok ||
                    typeof data !== "object" ||
                    data === null ||
                    !("item" in data) ||
                    typeof data.item !== "object" ||
                    data.item === null
                ) {
                    setActionError(
                        getResponseError(data) ??
                            "Не удалось применить ограничение. Попробуйте ещё раз.",
                    );
                    if (response.status === 409) {
                        setReloadNonce((value) => value + 1);
                    }
                    return false;
                }

                const created = data.item as AdminUserRestrictionItem;
                setRestrictionsState((current) => {
                    if (current.userId !== userId) {
                        return current;
                    }
                    const nextItems = [
                        created,
                        ...current.items.filter(
                            (existing) => existing.type !== created.type,
                        ),
                    ];
                    return {
                        ...current,
                        items: nextItems,
                    };
                });
                onRestrictionsChange?.(userId, true);
                return true;
            } catch {
                setActionError(
                    "Не удалось применить ограничение. Попробуйте ещё раз.",
                );
                return false;
            } finally {
                setSubmittingType(null);
            }
        },
        [userId, onRestrictionsChange],
    );

    const handleRevoke = useCallback(
        async (restriction: AdminUserRestrictionItem) => {
            if (!userId) {
                return;
            }

            setActionError(null);
            setRevokingId(restriction.id);

            try {
                const response = await fetch(
                    `/api/admin/users/${encodeURIComponent(userId)}/restrictions/${encodeURIComponent(restriction.id)}`,
                    {
                        method: "DELETE",
                    },
                );

                let data: unknown;
                try {
                    data = await response.json();
                } catch {
                    data = null;
                }

                if (!response.ok) {
                    setActionError(
                        getResponseError(data) ??
                            "Не удалось снять ограничение. Попробуйте ещё раз.",
                    );
                    if (response.status === 404) {
                        setReloadNonce((value) => value + 1);
                    }
                    return;
                }

                const nextHasActiveRestrictions =
                    restrictionsState.userId === userId &&
                    restrictionsState.items.some(
                        (existing) => existing.id !== restriction.id,
                    );
                setRestrictionsState((current) => {
                    if (current.userId !== userId) {
                        return current;
                    }
                    return {
                        ...current,
                        items: current.items.filter(
                            (existing) => existing.id !== restriction.id,
                        ),
                    };
                });
                onRestrictionsChange?.(userId, nextHasActiveRestrictions);
            } catch {
                setActionError(
                    "Не удалось снять ограничение. Попробуйте ещё раз.",
                );
            } finally {
                setRevokingId(null);
            }
        },
        [userId, restrictionsState, onRestrictionsChange],
    );

    return {
        items,
        canManage,
        isLoading,
        loadError,
        actionError: visibleActionError,
        submittingType,
        revokingId,
        clearActionError,
        handleRetry,
        handleApply,
        handleRevoke,
    };
}
