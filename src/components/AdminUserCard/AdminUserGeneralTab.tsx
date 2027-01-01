"use client";

import cn from "clsx";
import LocationIcon from "../../../public/icons/location.svg";
import CopyIcon from "../../../public/icons/copy.svg";
import CheckmarkIcon from "../../../public/icons/checkmark.svg";
import TelegramIcon from "../../../public/icons/telegram.svg";
import CalendarIcon from "../../../public/icons/calendar.svg";
import styles from "./AdminUserCard.module.scss";

export interface AdminUserGeneralTabProps {
    telegramId: string | null;
    city?: string;
    registeredAt: string;
    about?: string;
    isTelegramCopied: boolean;
    onCopyTelegram: (value: string) => void;
}

export default function AdminUserGeneralTab({
    telegramId,
    city,
    registeredAt,
    about,
    isTelegramCopied,
    onCopyTelegram,
}: AdminUserGeneralTabProps) {
    return (
        <>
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
                                    !telegramId && styles.fieldValueText_empty,
                                )}
                            >
                                {telegramId ?? "Не привязан"}
                            </span>
                            {telegramId && (
                                <button
                                    type="button"
                                    className={cn(
                                        styles.copyButton,
                                        isTelegramCopied &&
                                            styles.copyButton_copied,
                                    )}
                                    onClick={() => onCopyTelegram(telegramId)}
                                    aria-label={
                                        isTelegramCopied
                                            ? "Telegram ID скопирован"
                                            : "Скопировать Telegram ID"
                                    }
                                    title={
                                        isTelegramCopied
                                            ? "Скопировано"
                                            : "Скопировать Telegram ID"
                                    }
                                >
                                    {isTelegramCopied ? (
                                        <CheckmarkIcon
                                            className={styles.copyIcon}
                                        />
                                    ) : (
                                        <CopyIcon className={styles.copyIcon} />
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
                        <span className={styles.fieldLabel}>Регистрация</span>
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
        </>
    );
}
