"use client";

import { useState, type ComponentType, type SVGProps } from "react";
import cn from "clsx";
import { pluralizeRu } from "@/lib/pluralize";
import {
    ADMIN_USER_RESTRICTION_REASON_MAX_LENGTH,
    type AdminUserRestrictionDuration,
    type AdminUserRestrictionItem,
    type AdminUserRestrictionType,
} from "@/types/admin-users";
import PackageXIcon from "../../../public/icons/package-x.svg";
import CommentOffIcon from "../../../public/icons/comment-off.svg";
import EyeIcon from "../../../public/icons/eye.svg";
import ClockIcon from "../../../public/icons/clock.svg";
import styles from "./AdminUserCard.module.scss";

interface RestrictionConfig {
    type: AdminUserRestrictionType;
    title: string;
    description: string;
    Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const RESTRICTION_CONFIGS: RestrictionConfig[] = [
    {
        type: "create_products",
        title: "Создание товаров",
        description: "Публикация новых объявлений в каталоге",
        Icon: PackageXIcon,
    },
    {
        type: "post_comments",
        title: "Комментарии",
        description: "Возможность оставлять комментарии под объявлениями",
        Icon: CommentOffIcon,
    },
    {
        type: "view_content",
        title: "Просмотр контента",
        description: "Доступ к просмотру каталога и карточек товаров",
        Icon: EyeIcon,
    },
];

const DURATION_OPTIONS: {
    value: AdminUserRestrictionDuration;
    label: string;
}[] = [
    { value: "24h", label: "24 часа" },
    { value: "7d", label: "7 дней" },
    { value: "30d", label: "30 дней" },
    { value: "permanent", label: "Бессрочно" },
];

const DEFAULT_DURATION: AdminUserRestrictionDuration = "7d";

export interface AdminUserRestrictionsTabProps {
    items: AdminUserRestrictionItem[];
    canManage: boolean;
    isLoading: boolean;
    loadError: string | null;
    actionError: string | null;
    submittingType: AdminUserRestrictionType | null;
    revokingId: string | null;
    formatDate: (value: Date | string) => string;
    onRetry: () => void;
    onApply: (params: {
        type: AdminUserRestrictionType;
        duration: AdminUserRestrictionDuration;
        reason: string;
    }) => Promise<boolean>;
    onRevoke: (restriction: AdminUserRestrictionItem) => Promise<void>;
}

export default function AdminUserRestrictionsTab({
    items,
    canManage,
    isLoading,
    loadError,
    actionError,
    submittingType,
    revokingId,
    formatDate,
    onRetry,
    onApply,
    onRevoke,
}: AdminUserRestrictionsTabProps) {
    const [expandedType, setExpandedType] =
        useState<AdminUserRestrictionType | null>(null);
    const [duration, setDuration] =
        useState<AdminUserRestrictionDuration>(DEFAULT_DURATION);
    const [reason, setReason] = useState("");

    const activeByType = new Map<
        AdminUserRestrictionType,
        AdminUserRestrictionItem
    >();
    for (const item of items) {
        activeByType.set(item.type, item);
    }

    const activeCount = activeByType.size;
    const isBusy = submittingType !== null || revokingId !== null;

    const handleOpenForm = (type: AdminUserRestrictionType) => {
        setExpandedType(type);
        setDuration(DEFAULT_DURATION);
        setReason("");
    };

    const handleCloseForm = () => {
        if (submittingType !== null) {
            return;
        }
        setExpandedType(null);
        setDuration(DEFAULT_DURATION);
        setReason("");
    };

    const handleSubmit = async (type: AdminUserRestrictionType) => {
        const ok = await onApply({ type, duration, reason });
        if (ok) {
            setExpandedType(null);
            setDuration(DEFAULT_DURATION);
            setReason("");
        }
    };

    return (
        <div className={styles.restrictionsSection}>
            <div className={styles.restrictionsHeader}>
                <h3 className={styles.sectionTitle}>Ограничения доступа</h3>
                {!isLoading && !loadError && activeCount > 0 && (
                    <span className={styles.activeCountBadge}>
                        {activeCount}{" "}
                        {pluralizeRu(activeCount, [
                            "активно",
                            "активных",
                            "активных",
                        ])}
                    </span>
                )}
            </div>

            {actionError && (
                <div className={styles.restrictionsAlert} role="alert">
                    {actionError}
                </div>
            )}

            {isLoading ? (
                <div className={styles.restrictionsState} role="status">
                    Загружаем ограничения…
                </div>
            ) : loadError ? (
                <div className={styles.restrictionsState} role="alert">
                    <span>{loadError}</span>
                    <button
                        type="button"
                        className={styles.restrictionActionButton}
                        onClick={onRetry}
                    >
                        Повторить
                    </button>
                </div>
            ) : (
                <>
                    {!canManage && (
                        <div className={styles.readOnlyNote}>
                            У вас нет прав на изменение ограничений этого
                            пользователя.
                        </div>
                    )}

                    <div className={styles.restrictionsList}>
                        {RESTRICTION_CONFIGS.map(
                            ({ type, title, description, Icon }) => {
                                const active = activeByType.get(type) ?? null;
                                const isEditing =
                                    !active &&
                                    canManage &&
                                    expandedType === type;
                                const isSubmittingThis =
                                    submittingType === type;
                                const isRevokingThis =
                                    active !== null && revokingId === active.id;

                                if (active) {
                                    const expiryText = active.expiresAt
                                        ? `До ${formatDate(active.expiresAt)}`
                                        : "Бессрочно";

                                    return (
                                        <div
                                            key={type}
                                            className={cn(
                                                styles.restrictionCard,
                                                styles.restrictionCard_active,
                                            )}
                                        >
                                            <div
                                                className={
                                                    styles.restrictionCardTop
                                                }
                                            >
                                                <div
                                                    className={
                                                        styles.restrictionTitleGroup
                                                    }
                                                >
                                                    <Icon
                                                        className={cn(
                                                            styles.restrictionIcon,
                                                            styles.restrictionIcon_active,
                                                        )}
                                                    />
                                                    <span
                                                        className={
                                                            styles.restrictionTitle
                                                        }
                                                    >
                                                        {title}
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            styles.restrictionStatusBadge,
                                                            styles.restrictionStatusBadge_denied,
                                                        )}
                                                    >
                                                        Запрещено
                                                    </span>
                                                </div>

                                                {canManage && (
                                                    <button
                                                        type="button"
                                                        className={
                                                            styles.restrictionActionButton
                                                        }
                                                        disabled={isBusy}
                                                        onClick={() => {
                                                            void onRevoke(
                                                                active,
                                                            );
                                                        }}
                                                    >
                                                        {isRevokingThis
                                                            ? "Снимаем…"
                                                            : "Снять"}
                                                    </button>
                                                )}
                                            </div>

                                            <div
                                                className={
                                                    styles.restrictionDetails
                                                }
                                            >
                                                <div
                                                    className={
                                                        styles.restrictionMetaRow
                                                    }
                                                >
                                                    <ClockIcon
                                                        className={
                                                            styles.restrictionClockIcon
                                                        }
                                                    />
                                                    <span
                                                        className={
                                                            styles.restrictionExpiry
                                                        }
                                                    >
                                                        {expiryText}
                                                    </span>
                                                    {active.createdByName && (
                                                        <span
                                                            className={
                                                                styles.restrictionIssuer
                                                            }
                                                        >
                                                            • Выдал:{" "}
                                                            {
                                                                active.createdByName
                                                            }
                                                        </span>
                                                    )}
                                                </div>

                                                {active.reason && (
                                                    <p
                                                        className={
                                                            styles.restrictionReason
                                                        }
                                                    >
                                                        Причина: {active.reason}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    );
                                }

                                if (isEditing) {
                                    return (
                                        <div
                                            key={type}
                                            className={cn(
                                                styles.restrictionCard,
                                                styles.restrictionCard_editing,
                                            )}
                                        >
                                            <div
                                                className={
                                                    styles.restrictionCardTop
                                                }
                                            >
                                                <div
                                                    className={
                                                        styles.restrictionTitleGroup
                                                    }
                                                >
                                                    <Icon
                                                        className={
                                                            styles.restrictionIcon
                                                        }
                                                    />
                                                    <span
                                                        className={
                                                            styles.restrictionTitle
                                                        }
                                                    >
                                                        {title}
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            styles.restrictionStatusBadge,
                                                            styles.restrictionStatusBadge_allowed,
                                                        )}
                                                    >
                                                        Разрешено
                                                    </span>
                                                </div>

                                                <button
                                                    type="button"
                                                    className={
                                                        styles.restrictionCancelLink
                                                    }
                                                    disabled={isSubmittingThis}
                                                    onClick={handleCloseForm}
                                                >
                                                    Отмена
                                                </button>
                                            </div>

                                            <form
                                                className={
                                                    styles.restrictionForm
                                                }
                                                onSubmit={(event) => {
                                                    event.preventDefault();
                                                    void handleSubmit(type);
                                                }}
                                            >
                                                <div
                                                    className={
                                                        styles.restrictionFormGroup
                                                    }
                                                >
                                                    <span
                                                        className={
                                                            styles.restrictionFormLabel
                                                        }
                                                    >
                                                        Срок действия
                                                    </span>
                                                    <div
                                                        className={
                                                            styles.durationList
                                                        }
                                                        role="radiogroup"
                                                        aria-label="Срок действия ограничения"
                                                    >
                                                        {DURATION_OPTIONS.map(
                                                            (option) => {
                                                                const selected =
                                                                    duration ===
                                                                    option.value;
                                                                return (
                                                                    <button
                                                                        key={
                                                                            option.value
                                                                        }
                                                                        type="button"
                                                                        role="radio"
                                                                        aria-checked={
                                                                            selected
                                                                        }
                                                                        disabled={
                                                                            isSubmittingThis
                                                                        }
                                                                        className={cn(
                                                                            styles.durationChip,
                                                                            selected &&
                                                                                styles.durationChip_selected,
                                                                        )}
                                                                        onClick={() =>
                                                                            setDuration(
                                                                                option.value,
                                                                            )
                                                                        }
                                                                    >
                                                                        {
                                                                            option.label
                                                                        }
                                                                    </button>
                                                                );
                                                            },
                                                        )}
                                                    </div>
                                                </div>

                                                <div
                                                    className={
                                                        styles.restrictionFormGroup
                                                    }
                                                >
                                                    <label
                                                        htmlFor={`restriction-reason-${type}`}
                                                        className={
                                                            styles.restrictionFormLabel
                                                        }
                                                    >
                                                        Причина ограничения
                                                    </label>
                                                    <textarea
                                                        id={`restriction-reason-${type}`}
                                                        className={
                                                            styles.restrictionTextarea
                                                        }
                                                        rows={3}
                                                        maxLength={
                                                            ADMIN_USER_RESTRICTION_REASON_MAX_LENGTH
                                                        }
                                                        placeholder="Укажите причину ограничения (необязательно)"
                                                        value={reason}
                                                        disabled={
                                                            isSubmittingThis
                                                        }
                                                        onChange={(event) =>
                                                            setReason(
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                    />
                                                </div>

                                                <div
                                                    className={
                                                        styles.restrictionFormActions
                                                    }
                                                >
                                                    <button
                                                        type="button"
                                                        className={
                                                            styles.restrictionActionButton
                                                        }
                                                        disabled={
                                                            isSubmittingThis
                                                        }
                                                        onClick={
                                                            handleCloseForm
                                                        }
                                                    >
                                                        Отмена
                                                    </button>
                                                    <button
                                                        type="submit"
                                                        className={
                                                            styles.restrictionApplyButton
                                                        }
                                                        disabled={isBusy}
                                                    >
                                                        {isSubmittingThis
                                                            ? "Применяем…"
                                                            : "Применить ограничение"}
                                                    </button>
                                                </div>
                                            </form>
                                        </div>
                                    );
                                }

                                return (
                                    <div
                                        key={type}
                                        className={styles.restrictionCard}
                                    >
                                        <div
                                            className={
                                                styles.restrictionCardRow
                                            }
                                        >
                                            <div
                                                className={
                                                    styles.restrictionInfo
                                                }
                                            >
                                                <Icon
                                                    className={
                                                        styles.restrictionIcon
                                                    }
                                                />
                                                <div
                                                    className={
                                                        styles.restrictionTextBlock
                                                    }
                                                >
                                                    <div
                                                        className={
                                                            styles.restrictionTitleGroup
                                                        }
                                                    >
                                                        <span
                                                            className={
                                                                styles.restrictionTitle
                                                            }
                                                        >
                                                            {title}
                                                        </span>
                                                        <span
                                                            className={cn(
                                                                styles.restrictionStatusBadge,
                                                                styles.restrictionStatusBadge_allowed,
                                                            )}
                                                        >
                                                            Разрешено
                                                        </span>
                                                    </div>
                                                    <p
                                                        className={
                                                            styles.restrictionDescription
                                                        }
                                                    >
                                                        {description}
                                                    </p>
                                                </div>
                                            </div>

                                            {canManage && (
                                                <button
                                                    type="button"
                                                    className={
                                                        styles.restrictionActionButton
                                                    }
                                                    disabled={isBusy}
                                                    onClick={() =>
                                                        handleOpenForm(type)
                                                    }
                                                >
                                                    Ограничить
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            },
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
