"use client";

import { type ComponentType, type SVGProps } from "react";
import cn from "clsx";
import {
    canAssignUserRole,
    type AdminUserRole,
} from "@/types/admin-users";
import UserOutlineIcon from "../../../public/icons/user-outline.svg";
import ShieldCheckIcon from "../../../public/icons/shield-check.svg";
import ShieldIcon from "../../../public/icons/shield.svg";
import KeyIcon from "../../../public/icons/key.svg";
import LockIcon from "../../../public/icons/lock.svg";
import styles from "./AdminUserCard.module.scss";

interface RoleOptionConfig {
    role: AdminUserRole;
    title: string;
    description: string;
    Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const ROLE_OPTIONS: RoleOptionConfig[] = [
    {
        role: "user",
        title: "Пользователь",
        description:
            "Базовый доступ: просмотр каталога, публикация объявлений и комментариев",
        Icon: UserOutlineIcon,
    },
    {
        role: "moderator",
        title: "Модератор",
        description:
            "Модерация объявлений и комментариев, выдача ограничений пользователям",
        Icon: ShieldCheckIcon,
    },
    {
        role: "admin",
        title: "Администратор",
        description:
            "Управление пользователями, категориями и назначение модераторов",
        Icon: ShieldIcon,
    },
    {
        role: "superadmin",
        title: "Суперадмин",
        description:
            "Полный контроль над системой, администраторами и критическими настройками",
        Icon: KeyIcon,
    },
];

export interface AdminUserRoleTabProps {
    formId: string;
    currentRole: AdminUserRole;
    draftRole: AdminUserRole | null;
    actorRole: AdminUserRole;
    canManage: boolean;
    isSaving: boolean;
    error: string | null;
    successMessage: string | null;
    onDraftRoleChange: (nextRole: AdminUserRole | null) => void;
    onClearFeedback: () => void;
    onSave: (nextRole: AdminUserRole) => Promise<boolean>;
}

export default function AdminUserRoleTab({
    formId,
    currentRole,
    draftRole,
    actorRole,
    canManage,
    isSaving,
    error,
    successMessage,
    onDraftRoleChange,
    onClearFeedback,
    onSave,
}: AdminUserRoleTabProps) {
    const selectedRole = draftRole ?? currentRole;
    const hasChanges = canManage && selectedRole !== currentRole;

    const handleSelectRole = (nextRole: AdminUserRole) => {
        if (!canManage || isSaving || !canAssignUserRole(actorRole, nextRole)) {
            return;
        }
        onClearFeedback();
        onDraftRoleChange(nextRole === currentRole ? null : nextRole);
    };

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!hasChanges || isSaving) {
            return;
        }

        await onSave(selectedRole);
    };

    return (
        <form
            id={formId}
            className={styles.roleSection}
            onSubmit={handleSubmit}
        >
            <h3 className={styles.sectionTitle}>Управление ролью</h3>

            {!canManage && (
                <div className={styles.readOnlyNote}>
                    У вас нет прав на изменение роли этого пользователя.
                </div>
            )}

            {error && (
                <div className={styles.restrictionsAlert} role="alert">
                    {error}
                </div>
            )}

            {successMessage && (
                <div className={styles.roleSuccessAlert} role="status">
                    {successMessage}
                </div>
            )}

            <div
                className={styles.roleOptionsList}
                role="radiogroup"
                aria-label="Выбор роли пользователя"
            >
                {ROLE_OPTIONS.map(({ role, title, description, Icon }) => {
                    const isCurrent = role === currentRole;
                    const isAvailable =
                        canManage && canAssignUserRole(actorRole, role);
                    const isSelected = selectedRole === role;
                    const showUnavailable = !isAvailable && !isCurrent;

                    return (
                        <button
                            key={role}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            disabled={!isAvailable || isSaving}
                            className={cn(
                                styles.roleOptionCard,
                                isSelected &&
                                    isAvailable &&
                                    styles.roleOptionCard_selected,
                                !isAvailable && styles.roleOptionCard_disabled,
                            )}
                            onClick={() => handleSelectRole(role)}
                        >
                            <span
                                className={cn(
                                    styles.roleRadio,
                                    isSelected && styles.roleRadio_checked,
                                    !isAvailable && styles.roleRadio_disabled,
                                )}
                                aria-hidden="true"
                            />

                            <Icon
                                className={cn(
                                    styles.roleOptionIcon,
                                    isSelected &&
                                        isAvailable &&
                                        styles.roleOptionIcon_selected,
                                    !isAvailable &&
                                        styles.roleOptionIcon_disabled,
                                )}
                                aria-hidden="true"
                            />

                            <span className={styles.roleOptionBody}>
                                <span className={styles.roleOptionTitleRow}>
                                    <span className={styles.roleOptionTitle}>
                                        {title}
                                    </span>
                                    {isCurrent && (
                                        <span className={styles.roleCurrentBadge}>
                                            Текущая
                                        </span>
                                    )}
                                </span>
                                <span className={styles.roleOptionDescription}>
                                    {description}
                                </span>
                            </span>

                            {showUnavailable && (
                                <span className={styles.roleUnavailable}>
                                    <LockIcon
                                        className={styles.roleLockIcon}
                                        aria-hidden="true"
                                    />
                                    <span>Недоступно</span>
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>
        </form>
    );
}
