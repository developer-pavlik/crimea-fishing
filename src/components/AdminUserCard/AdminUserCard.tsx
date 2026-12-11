"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
    Dialog,
    DialogDismiss,
    DialogHeading,
    Tab,
    TabList,
    TabPanel,
    TabProvider,
} from "@ariakit/react";
import cn from "clsx";
import {
    canManageUserRole,
    canViewRoleManagementTab,
    DEFAULT_USER_NAME,
    isAdminUserRole,
    type AdminCurrentActor,
    type AdminUserRestrictionDuration,
    type AdminUserRestrictionItem,
    type AdminUserRestrictionsResponse,
    type AdminUserRestrictionType,
    type AdminUserRole,
} from "@/types/admin-users";
import UserIcon from "../../../public/icons/user.svg";
import LocationIcon from "../../../public/icons/location.svg";
import CopyIcon from "../../../public/icons/copy.svg";
import CheckmarkIcon from "../../../public/icons/checkmark.svg";
import ExternalLinkIcon from "../../../public/icons/external-link.svg";
import TelegramIcon from "../../../public/icons/telegram.svg";
import CalendarIcon from "../../../public/icons/calendar.svg";
import AdminUserRestrictionsTab from "./AdminUserRestrictionsTab";
import AdminUserRoleTab from "./AdminUserRoleTab";
import styles from "./AdminUserCard.module.scss";

export type AdminUserCardTab = "general" | "restrictions" | "role";

export interface AdminUserCardData {
    id: string;
    name: string;
    photoUrl?: string | null;
    role: AdminUserRole;
    telegramId?: string | number | null;
    city?: string | null;
    createdAt: Date | string;
    about?: string | null;
}

type CopyField = "userId" | "telegramId";

interface CopiedState {
    userId: string;
    field: CopyField;
}

interface RestrictionsState {
    userId: string;
    status: "loading" | "ready" | "error";
    items: AdminUserRestrictionItem[];
    canManage: boolean;
    loadError: string | null;
}

const COPY_FEEDBACK_DURATION_MS = 1500;

export interface AdminUserCardProps {
    open: boolean;
    onClose: () => void;
    user: AdminUserCardData | null;
    currentActor?: AdminCurrentActor | null;
    initialTab?: AdminUserCardTab;
    onRestrictionsChange?: (
        userId: string,
        hasActiveRestrictions: boolean,
    ) => void;
    onRoleChange?: (userId: string, nextRole: AdminUserRole) => void;
}

const ROLE_LABELS: Record<AdminUserRole, string> = {
    user: "Пользователь",
    moderator: "Модератор",
    admin: "Администратор",
    superadmin: "Суперадмин",
};

const SHORT_MONTHS_RU = [
    "янв",
    "фев",
    "мар",
    "апр",
    "мая",
    "июн",
    "июл",
    "авг",
    "сен",
    "окт",
    "ноя",
    "дек",
];

function formatDateRu(value: Date | string): string {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    const day = date.getDate();
    const month = SHORT_MONTHS_RU[date.getMonth()];
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");

    return `${day} ${month} ${year}, ${hours}:${minutes}`;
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

export default function AdminUserCard({
    open,
    onClose,
    user,
    currentActor = null,
    initialTab = "general",
    onRestrictionsChange,
    onRoleChange,
}: AdminUserCardProps) {
    const [copiedState, setCopiedState] = useState<CopiedState | null>(null);
    const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const canSeeRoleTab = currentActor
        ? canViewRoleManagementTab(currentActor.role)
        : false;
    const effectiveInitialTab: AdminUserCardTab =
        initialTab === "role" && !canSeeRoleTab ? "general" : initialTab;

    const sessionKey = open && user ? `${user.id}:${effectiveInitialTab}` : "";
    const [tabOverride, setTabOverride] = useState<{
        sessionKey: string;
        tab: AdminUserCardTab;
    } | null>(null);
    const rawActiveTab: AdminUserCardTab =
        tabOverride && tabOverride.sessionKey === sessionKey
            ? tabOverride.tab
            : effectiveInitialTab;
    const activeTab: AdminUserCardTab =
        rawActiveTab === "role" && !canSeeRoleTab ? "general" : rawActiveTab;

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
    const [isSavingRole, setIsSavingRole] = useState(false);
    const [roleFeedback, setRoleFeedback] = useState<{
        userId: string;
        error: string | null;
        success: string | null;
    } | null>(null);

    const clearCopyTimer = useCallback(() => {
        if (copyTimerRef.current) {
            clearTimeout(copyTimerRef.current);
            copyTimerRef.current = null;
        }
    }, []);

    useEffect(() => clearCopyTimer, [clearCopyTimer]);

    const userId = open && user ? user.id : null;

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
    const isLoadingRestrictions =
        userId !== null &&
        (!currentRestrictionsLoaded || restrictionsState.status === "loading");
    const restrictionItems = currentRestrictionsLoaded
        ? restrictionsState.items
        : [];
    const canManageRestrictions = currentRestrictionsLoaded
        ? restrictionsState.canManage
        : false;
    const restrictionsLoadError = currentRestrictionsLoaded
        ? restrictionsState.loadError
        : null;
    const visibleActionError = currentRestrictionsLoaded ? actionError : null;

    const handleRetryRestrictions = useCallback(() => {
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

    const handleApplyRestriction = useCallback(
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

    const handleRevokeRestriction = useCallback(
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

    const visibleRoleError =
        userId !== null && roleFeedback?.userId === userId
            ? roleFeedback.error
            : null;
    const visibleRoleSuccess =
        userId !== null && roleFeedback?.userId === userId
            ? roleFeedback.success
            : null;

    const handleClearRoleFeedback = useCallback(() => {
        setRoleFeedback(null);
    }, []);

    const handleSaveRole = useCallback(
        async (nextRole: AdminUserRole): Promise<boolean> => {
            if (!userId) {
                return false;
            }

            setRoleFeedback(null);
            setIsSavingRole(true);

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
                    setRoleFeedback({
                        userId,
                        error:
                            getResponseError(data) ??
                            "Не удалось изменить роль. Попробуйте ещё раз.",
                        success: null,
                    });
                    return false;
                }

                onRoleChange?.(userId, updatedRole);
                setRoleFeedback({
                    userId,
                    error: null,
                    success: "Роль пользователя обновлена.",
                });
                return true;
            } catch {
                setRoleFeedback({
                    userId,
                    error: "Не удалось изменить роль. Попробуйте ещё раз.",
                    success: null,
                });
                return false;
            } finally {
                setIsSavingRole(false);
            }
        },
        [userId, onRoleChange],
    );

    const copiedField =
        open && user && copiedState?.userId === user.id
            ? copiedState.field
            : null;

    const handleCopy = useCallback(
        async (field: CopyField, value: string) => {
            if (!user || !navigator.clipboard?.writeText) {
                return;
            }

            try {
                await navigator.clipboard.writeText(value);
                clearCopyTimer();
                setCopiedState({ userId: user.id, field });
                copyTimerRef.current = setTimeout(() => {
                    copyTimerRef.current = null;
                    setCopiedState(null);
                }, COPY_FEEDBACK_DURATION_MS);
            } catch {
                // Игнорируем ошибку доступа к буферу обмена.
            }
        },
        [user, clearCopyTimer],
    );

    const displayName = user?.name.trim() || DEFAULT_USER_NAME;
    const shortId = user ? user.id.slice(0, 8) : "";
    const avatarUrl = user?.photoUrl?.trim();
    const role = user?.role ?? "user";
    const rawTelegramId =
        user?.telegramId !== undefined && user?.telegramId !== null
            ? String(user.telegramId).trim()
            : "";
    const telegramId = rawTelegramId.length > 0 ? rawTelegramId : null;
    const city = user?.city?.trim();
    const about = user?.about?.trim();
    const registeredAt = user ? formatDateRu(user.createdAt) : "—";
    const publicProfileHref = user
        ? `/user/${encodeURIComponent(user.id)}`
        : undefined;
    const activeRestrictionsCount = restrictionItems.length;
    const canManageRole =
        currentActor !== null &&
        user !== null &&
        canManageUserRole(currentActor.id, currentActor.role, user.id, role);

    const handleAutoFocusOnHide = useCallback((element: HTMLElement | null) => {
        element?.focus({ preventScroll: true });
        return false;
    }, []);

    return (
        <Dialog
            open={open && Boolean(user)}
            onClose={onClose}
            modal
            autoFocusOnHide={handleAutoFocusOnHide}
            backdrop={<div className={styles.backdrop} />}
            className={styles.popup}
        >
            <div className={styles.header}>
                <div className={styles.headerUser}>
                    <div className={styles.avatar}>
                        {avatarUrl ? (
                            <Image
                                src={avatarUrl}
                                alt={displayName}
                                width={56}
                                height={56}
                                unoptimized
                                className={styles.avatarImage}
                            />
                        ) : (
                            <UserIcon className={styles.avatarFallback} />
                        )}
                    </div>

                    <div className={styles.headerInfo}>
                        <div className={styles.nameRow}>
                            <DialogHeading className={styles.name}>
                                {displayName}
                            </DialogHeading>
                            <span
                                className={cn(
                                    styles.roleBadge,
                                    styles[`roleBadge_${role}`],
                                )}
                            >
                                {ROLE_LABELS[role]}
                            </span>
                        </div>

                        <div className={styles.idRow}>
                            <span className={styles.userId} title={user?.id}>
                                ID #{shortId}
                            </span>
                            <button
                                type="button"
                                className={cn(
                                    styles.copyButton,
                                    copiedField === "userId" &&
                                        styles.copyButton_copied,
                                )}
                                onClick={() => {
                                    if (user) {
                                        void handleCopy("userId", user.id);
                                    }
                                }}
                                aria-label={
                                    copiedField === "userId"
                                        ? "ID пользователя скопирован"
                                        : "Скопировать ID пользователя"
                                }
                                title={
                                    copiedField === "userId"
                                        ? "Скопировано"
                                        : "Скопировать полный ID"
                                }
                            >
                                {copiedField === "userId" ? (
                                    <CheckmarkIcon className={styles.copyIcon} />
                                ) : (
                                    <CopyIcon className={styles.copyIcon} />
                                )}
                            </button>
                        </div>
                    </div>
                </div>

                <div className={styles.headerActions}>
                    {publicProfileHref && (
                        <a
                            href={publicProfileHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.publicProfileButton}
                        >
                            <ExternalLinkIcon
                                className={styles.publicProfileIcon}
                            />
                            <span>Публичный профиль</span>
                        </a>
                    )}

                    <DialogDismiss
                        className={styles.closeButton}
                        aria-label="Закрыть"
                    >
                        <span aria-hidden="true">×</span>
                    </DialogDismiss>
                </div>
            </div>

            <TabProvider
                selectedId={activeTab}
                setSelectedId={(selectedId) => {
                    if (
                        selectedId === "general" ||
                        selectedId === "restrictions" ||
                        (selectedId === "role" && canSeeRoleTab)
                    ) {
                        setActionError(null);
                        setRoleFeedback(null);
                        setTabOverride({ sessionKey, tab: selectedId });
                    }
                }}
            >
                <TabList
                    className={styles.tabList}
                    aria-label="Разделы карточки пользователя"
                >
                    <Tab id="general" className={styles.tab}>
                        Основные данные
                    </Tab>
                    <Tab id="restrictions" className={styles.tab}>
                        <span>Ограничения доступа</span>
                        {!isLoadingRestrictions &&
                            !restrictionsLoadError &&
                            activeRestrictionsCount > 0 && (
                                <span className={styles.tabBadge}>
                                    {activeRestrictionsCount}
                                </span>
                            )}
                    </Tab>
                    {canSeeRoleTab && (
                        <Tab id="role" className={styles.tab}>
                            Управление ролью
                        </Tab>
                    )}
                </TabList>

                <div className={styles.body}>
                    <TabPanel tabId="general" className={styles.tabPanel}>
                        <h3 className={styles.sectionTitle}>Основные данные</h3>

                        <div className={styles.infoCard}>
                            <div className={styles.infoGrid}>
                                <div className={styles.infoItem}>
                                    <span className={styles.fieldLabel}>
                                        Telegram
                                    </span>
                                    <div className={styles.fieldValue}>
                                        <TelegramIcon
                                            className={styles.telegramIcon}
                                        />
                                        <span
                                            className={cn(
                                                styles.fieldValueText,
                                                !telegramId &&
                                                    styles.fieldValueText_empty,
                                            )}
                                        >
                                            {telegramId ?? "Не привязан"}
                                        </span>
                                        {telegramId && (
                                            <button
                                                type="button"
                                                className={cn(
                                                    styles.copyButton,
                                                    copiedField ===
                                                        "telegramId" &&
                                                        styles.copyButton_copied,
                                                )}
                                                onClick={() => {
                                                    void handleCopy(
                                                        "telegramId",
                                                        telegramId,
                                                    );
                                                }}
                                                aria-label={
                                                    copiedField === "telegramId"
                                                        ? "Telegram ID скопирован"
                                                        : "Скопировать Telegram ID"
                                                }
                                                title={
                                                    copiedField === "telegramId"
                                                        ? "Скопировано"
                                                        : "Скопировать Telegram ID"
                                                }
                                            >
                                                {copiedField ===
                                                "telegramId" ? (
                                                    <CheckmarkIcon
                                                        className={
                                                            styles.copyIcon
                                                        }
                                                    />
                                                ) : (
                                                    <CopyIcon
                                                        className={
                                                            styles.copyIcon
                                                        }
                                                    />
                                                )}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className={styles.infoItem}>
                                    <span className={styles.fieldLabel}>
                                        Город
                                    </span>
                                    <div className={styles.fieldValue}>
                                        <LocationIcon
                                            className={styles.locationIcon}
                                        />
                                        <span
                                            className={cn(
                                                styles.fieldValueText,
                                                !city &&
                                                    styles.fieldValueText_empty,
                                            )}
                                        >
                                            {city ?? "Не указан"}
                                        </span>
                                    </div>
                                </div>

                                <div className={styles.infoItem}>
                                    <span className={styles.fieldLabel}>
                                        Регистрация
                                    </span>
                                    <div className={styles.fieldValue}>
                                        <CalendarIcon
                                            className={styles.metaIcon}
                                        />
                                        <span className={styles.fieldValueText}>
                                            {registeredAt}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className={styles.cardDivider} />

                            <div className={styles.aboutBlock}>
                                <span className={styles.fieldLabel}>
                                    О себе
                                </span>
                                <p
                                    className={cn(
                                        styles.aboutText,
                                        !about && styles.aboutText_empty,
                                    )}
                                >
                                    {about ??
                                        "Пользователь пока ничего не указал о себе."}
                                </p>
                            </div>
                        </div>
                    </TabPanel>

                    <TabPanel tabId="restrictions" className={styles.tabPanel}>
                        <AdminUserRestrictionsTab
                            key={userId ?? "none"}
                            items={restrictionItems}
                            canManage={canManageRestrictions}
                            isLoading={isLoadingRestrictions}
                            loadError={restrictionsLoadError}
                            actionError={visibleActionError}
                            submittingType={submittingType}
                            revokingId={revokingId}
                            formatDate={formatDateRu}
                            onRetry={handleRetryRestrictions}
                            onApply={handleApplyRestriction}
                            onRevoke={handleRevokeRestriction}
                        />
                    </TabPanel>

                    {canSeeRoleTab && currentActor && (
                        <TabPanel tabId="role" className={styles.tabPanel}>
                            <AdminUserRoleTab
                                key={userId ?? "none"}
                                currentRole={role}
                                actorRole={currentActor.role}
                                canManage={canManageRole}
                                isSaving={isSavingRole}
                                error={visibleRoleError}
                                successMessage={visibleRoleSuccess}
                                onClearFeedback={handleClearRoleFeedback}
                                onSave={handleSaveRole}
                            />
                        </TabPanel>
                    )}
                </div>
            </TabProvider>

            <div className={styles.footer}>
                <DialogDismiss className={styles.footerCloseButton}>
                    Закрыть
                </DialogDismiss>
            </div>
        </Dialog>
    );
}
