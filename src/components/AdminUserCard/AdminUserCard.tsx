"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { DialogDismiss, Tab, TabList, TabPanel, TabProvider } from "@ariakit/react";
import cn from "clsx";
import Popup from "@/components/ui/Popup/Popup";
import {
    canManageUserRole,
    canViewRoleManagementTab,
    DEFAULT_USER_NAME,
    type AdminCurrentActor,
    type AdminUserRole,
} from "@/types/admin-users";
import UserIcon from "../../../public/icons/user.svg";
import CopyIcon from "../../../public/icons/copy.svg";
import CheckmarkIcon from "../../../public/icons/checkmark.svg";
import ExternalLinkIcon from "../../../public/icons/external-link.svg";
import AdminUserGeneralTab from "./AdminUserGeneralTab";
import AdminUserRestrictionsTab from "./AdminUserRestrictionsTab";
import AdminUserRoleTab from "./AdminUserRoleTab";
import { useAdminUserRestrictions } from "./useAdminUserRestrictions";
import { useAdminUserRole } from "./useAdminUserRole";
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
    const [cachedUser, setCachedUser] = useState<AdminUserCardData | null>(
        user,
    );
    if (user && user !== cachedUser) {
        setCachedUser(user);
    }
    const displayUser = user ?? cachedUser;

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

    const userId = open && user ? user.id : null;

    const restrictions = useAdminUserRestrictions({
        userId,
        onRestrictionsChange,
    });

    const roleState = useAdminUserRole({
        userId,
        onRoleChange,
    });

    const clearCopyTimer = useCallback(() => {
        if (copyTimerRef.current) {
            clearTimeout(copyTimerRef.current);
            copyTimerRef.current = null;
        }
    }, []);

    useEffect(() => clearCopyTimer, [clearCopyTimer]);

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

    const displayName = displayUser?.name.trim() || DEFAULT_USER_NAME;
    const shortId = displayUser ? displayUser.id.slice(0, 8) : "";
    const avatarUrl = displayUser?.photoUrl?.trim();
    const role = displayUser?.role ?? "user";
    const rawTelegramId =
        displayUser?.telegramId !== undefined &&
        displayUser?.telegramId !== null
            ? String(displayUser.telegramId).trim()
            : "";
    const telegramId = rawTelegramId.length > 0 ? rawTelegramId : null;
    const city = displayUser?.city?.trim();
    const about = displayUser?.about?.trim();
    const registeredAt = displayUser
        ? formatDateRu(displayUser.createdAt)
        : "—";
    const publicProfileHref = displayUser
        ? `/user/${encodeURIComponent(displayUser.id)}`
        : undefined;
    const activeRestrictionsCount = restrictions.items.length;
    const canManageRole =
        currentActor !== null &&
        displayUser !== null &&
        canManageUserRole(
            currentActor.id,
            currentActor.role,
            displayUser.id,
            role,
        );

    const handleAutoFocusOnHide = useCallback((element: HTMLElement | null) => {
        element?.focus({ preventScroll: true });
        return false;
    }, []);

    const headerTitle = (
        <>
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
                        <span className={styles.name}>{displayName}</span>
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
                        <span className={styles.userId} title={displayUser?.id}>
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

            {publicProfileHref && (
                <a
                    href={publicProfileHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.publicProfileButton}
                >
                    <ExternalLinkIcon className={styles.publicProfileIcon} />
                    <span>Публичный профиль</span>
                </a>
            )}
        </>
    );

    return (
        <Popup
            mobileBottomSheet
            open={open && Boolean(user)}
            onClose={onClose}
            autoFocusOnHide={handleAutoFocusOnHide}
            title={headerTitle}
            className={styles.popup}
            classNames={{
                header: styles.header,
                title: styles.headerTitle,
                closeButton: styles.closeButton,
                content: styles.content,
            }}
        >
            <TabProvider
                selectedId={activeTab}
                setSelectedId={(selectedId) => {
                    if (
                        selectedId === "general" ||
                        selectedId === "restrictions" ||
                        (selectedId === "role" && canSeeRoleTab)
                    ) {
                        restrictions.clearActionError();
                        roleState.clearFeedback();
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
                        {!restrictions.isLoading &&
                            !restrictions.loadError &&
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
                        <AdminUserGeneralTab
                            telegramId={telegramId}
                            city={city}
                            registeredAt={registeredAt}
                            about={about}
                            isTelegramCopied={copiedField === "telegramId"}
                            onCopyTelegram={(value) => {
                                void handleCopy("telegramId", value);
                            }}
                        />
                    </TabPanel>

                    <TabPanel tabId="restrictions" className={styles.tabPanel}>
                        <AdminUserRestrictionsTab
                            key={userId ?? "none"}
                            items={restrictions.items}
                            canManage={restrictions.canManage}
                            isLoading={restrictions.isLoading}
                            loadError={restrictions.loadError}
                            actionError={restrictions.actionError}
                            submittingType={restrictions.submittingType}
                            revokingId={restrictions.revokingId}
                            formatDate={formatDateRu}
                            onRetry={restrictions.handleRetry}
                            onApply={restrictions.handleApply}
                            onRevoke={restrictions.handleRevoke}
                        />
                    </TabPanel>

                    {canSeeRoleTab && currentActor && (
                        <TabPanel tabId="role" className={styles.tabPanel}>
                            <AdminUserRoleTab
                                key={userId ?? "none"}
                                currentRole={role}
                                actorRole={currentActor.role}
                                canManage={canManageRole}
                                isSaving={roleState.isSaving}
                                error={roleState.error}
                                successMessage={roleState.successMessage}
                                onClearFeedback={roleState.clearFeedback}
                                onSave={roleState.handleSaveRole}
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
        </Popup>
    );
}
