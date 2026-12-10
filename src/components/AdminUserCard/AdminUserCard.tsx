"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Dialog, DialogDismiss, DialogHeading } from "@ariakit/react";
import cn from "clsx";
import {
    DEFAULT_USER_NAME,
    type AdminUserRole,
} from "@/types/admin-users";
import UserIcon from "../../../public/icons/user.svg";
import LocationIcon from "../../../public/icons/location.svg";
import CopyIcon from "../../../public/icons/copy.svg";
import CheckmarkIcon from "../../../public/icons/checkmark.svg";
import ExternalLinkIcon from "../../../public/icons/external-link.svg";
import TelegramIcon from "../../../public/icons/telegram.svg";
import CalendarIcon from "../../../public/icons/calendar.svg";
import styles from "./AdminUserCard.module.scss";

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

function formatRegistrationDate(value: Date | string): string {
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
}: AdminUserCardProps) {
    const [copiedState, setCopiedState] = useState<CopiedState | null>(null);
    const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    const registeredAt = user ? formatRegistrationDate(user.createdAt) : "—";
    const publicProfileHref = user
        ? `/user/${encodeURIComponent(user.id)}`
        : undefined;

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

            <div className={styles.body}>
                <h3 className={styles.sectionTitle}>Основные данные</h3>

                <div className={styles.infoCard}>
                    <div className={styles.infoGrid}>
                        <div className={styles.infoItem}>
                            <span className={styles.fieldLabel}>Telegram</span>
                            <div className={styles.fieldValue}>
                                <TelegramIcon className={styles.telegramIcon} />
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
                                            copiedField === "telegramId" &&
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
                                        {copiedField === "telegramId" ? (
                                            <CheckmarkIcon
                                                className={styles.copyIcon}
                                            />
                                        ) : (
                                            <CopyIcon
                                                className={styles.copyIcon}
                                            />
                                        )}
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className={styles.infoItem}>
                            <span className={styles.fieldLabel}>Город</span>
                            <div className={styles.fieldValue}>
                                <LocationIcon className={styles.locationIcon} />
                                <span
                                    className={cn(
                                        styles.fieldValueText,
                                        !city && styles.fieldValueText_empty,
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
                                <CalendarIcon className={styles.metaIcon} />
                                <span className={styles.fieldValueText}>
                                    {registeredAt}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className={styles.cardDivider} />

                    <div className={styles.aboutBlock}>
                        <span className={styles.fieldLabel}>О себе</span>
                        <p
                            className={cn(
                                styles.aboutText,
                                !about && styles.aboutText_empty,
                            )}
                        >
                            {about ?? "Пользователь пока ничего не указал о себе."}
                        </p>
                    </div>
                </div>
            </div>

            <div className={styles.footer}>
                <DialogDismiss className={styles.footerCloseButton}>
                    Закрыть
                </DialogDismiss>
            </div>
        </Dialog>
    );
}
