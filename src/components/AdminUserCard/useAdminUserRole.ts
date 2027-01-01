"use client";

import { useCallback, useState } from "react";
import { isAdminUserRole, type AdminUserRole } from "@/types/admin-users";
import { getResponseError } from "./useAdminUserRestrictions";

interface UseAdminUserRoleOptions {
    userId: string | null;
    onRoleChange?: (userId: string, nextRole: AdminUserRole) => void;
}

export function useAdminUserRole({
    userId,
    onRoleChange,
}: UseAdminUserRoleOptions) {
    const [isSaving, setIsSaving] = useState(false);
    const [feedback, setFeedback] = useState<{
        userId: string;
        error: string | null;
        success: string | null;
    } | null>(null);

    const error =
        userId !== null && feedback?.userId === userId ? feedback.error : null;
    const successMessage =
        userId !== null && feedback?.userId === userId
            ? feedback.success
            : null;

    const clearFeedback = useCallback(() => {
        setFeedback(null);
    }, []);

    const handleSaveRole = useCallback(
        async (nextRole: AdminUserRole): Promise<boolean> => {
            if (!userId) {
                return false;
            }

            setFeedback(null);
            setIsSaving(true);

            try {
                const response = await fetch(
                    `/api/admin/users/${encodeURIComponent(userId)}/role`,
                    {
                        method: "PATCH",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({ role: nextRole }),
                    },
                );

                let data: unknown;
                try {
                    data = await response.json();
                } catch {
                    data = null;
                }

                const updatedRole =
                    typeof data === "object" &&
                    data !== null &&
                    "user" in data &&
                    typeof data.user === "object" &&
                    data.user !== null &&
                    "role" in data.user &&
                    typeof data.user.role === "string" &&
                    isAdminUserRole(data.user.role)
                        ? data.user.role
                        : null;

                if (!response.ok || !updatedRole) {
                    setFeedback({
                        userId,
                        error:
                            getResponseError(data) ??
                            "Не удалось изменить роль. Попробуйте ещё раз.",
                        success: null,
                    });
                    return false;
                }

                onRoleChange?.(userId, updatedRole);
                setFeedback({
                    userId,
                    error: null,
                    success: "Роль пользователя обновлена.",
                });
                return true;
            } catch {
                setFeedback({
                    userId,
                    error: "Не удалось изменить роль. Попробуйте ещё раз.",
                    success: null,
                });
                return false;
            } finally {
                setIsSaving(false);
            }
        },
        [userId, onRoleChange],
    );

    return {
        isSaving,
        error,
        successMessage,
        clearFeedback,
        handleSaveRole,
    };
}
