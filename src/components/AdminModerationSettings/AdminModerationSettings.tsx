'use client';

import { useState } from 'react';
import cn from 'clsx';
import Popup from '@/components/ui/Popup/Popup';
import Switch from '@/components/ui/Switch/Switch';
import { Button } from '@/components/ui/Button/Button';
import type { AdminModerationSettingsData } from '@/types/admin-products';
import GearIcon from '../../../public/icons/gear.svg';
import styles from './AdminModerationSettings.module.scss';

export interface AdminModerationSettingsProps {
    initialSettings: AdminModerationSettingsData;
}

export default function AdminModerationSettings({
    initialSettings,
}: AdminModerationSettingsProps) {
    const [savedSettings, setSavedSettings] =
        useState<AdminModerationSettingsData>(initialSettings);
    const [open, setOpen] = useState(false);
    const [productModerationEnabled, setProductModerationEnabled] = useState(
        initialSettings.productModerationEnabled,
    );
    const [remoderateOnEdit, setRemoderateOnEdit] = useState(
        initialSettings.remoderateOnEdit,
    );
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleOpen = () => {
        setProductModerationEnabled(savedSettings.productModerationEnabled);
        setRemoderateOnEdit(savedSettings.remoderateOnEdit);
        setError(null);
        setOpen(true);
    };

    const handleClose = () => {
        if (isSaving) return;
        setOpen(false);
        setError(null);
    };

    const handleTogglePremoderation = (
        event: React.ChangeEvent<HTMLInputElement>,
    ) => {
        const checked = event.target.checked;
        setProductModerationEnabled(checked);
        if (!checked) {
            setRemoderateOnEdit(false);
        }
    };

    const handleToggleRemoderate = (
        event: React.ChangeEvent<HTMLInputElement>,
    ) => {
        setRemoderateOnEdit(event.target.checked);
    };

    const handleSave = async () => {
        if (isSaving) return;

        setIsSaving(true);
        setError(null);

        try {
            const response = await fetch('/api/admin/moderation-settings', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    productModerationEnabled,
                    remoderateOnEdit: productModerationEnabled
                        ? remoderateOnEdit
                        : false,
                }),
            });

            let result: unknown = null;
            try {
                result = await response.json();
            } catch {
                result = null;
            }

            if (!response.ok) {
                const message =
                    result &&
                    typeof result === 'object' &&
                    'error' in result &&
                    typeof result.error === 'string'
                        ? result.error
                        : 'Не удалось сохранить настройки модерации.';
                setError(message);
                return;
            }

            if (
                result &&
                typeof result === 'object' &&
                'productModerationEnabled' in result &&
                typeof result.productModerationEnabled === 'boolean' &&
                'remoderateOnEdit' in result &&
                typeof result.remoderateOnEdit === 'boolean'
            ) {
                setSavedSettings({
                    productModerationEnabled: result.productModerationEnabled,
                    remoderateOnEdit: result.remoderateOnEdit,
                });
            } else {
                setSavedSettings({
                    productModerationEnabled,
                    remoderateOnEdit: productModerationEnabled
                        ? remoderateOnEdit
                        : false,
                });
            }

            setOpen(false);
        } catch {
            setError('Не удалось сохранить настройки модерации. Попробуйте ещё раз.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <>
            <button
                type="button"
                className={styles.triggerButton}
                onClick={handleOpen}
            >
                <GearIcon className={styles.gearIcon} aria-hidden="true" />
                <span className={styles.triggerLabel}>Настройки модерации</span>
                <span
                    className={cn(
                        styles.statusBadge,
                        savedSettings.productModerationEnabled
                            ? styles.statusBadge_on
                            : styles.statusBadge_off,
                    )}
                >
                    <span className={styles.statusDot} aria-hidden="true" />
                    {savedSettings.productModerationEnabled
                        ? 'Модерация вкл'
                        : 'Модерация выкл'}
                </span>
            </button>

            <Popup
                open={open}
                onClose={handleClose}
                title={
                    <div className={styles.modalTitleGroup}>
                        <span className={styles.modalTitle}>Настройки модерации</span>
                        <span className={styles.modalSubtitle}>
                            Глобальные правила публикации объявлений
                        </span>
                    </div>
                }
                className={styles.modal}
                classNames={{
                    header: styles.modalHeader,
                    content: styles.modalContent,
                }}
            >
                <div className={styles.body}>
                    <div className={styles.settingCard}>
                        <div className={styles.settingText}>
                            <div className={styles.settingTitle}>
                                Премодерация новых товаров
                            </div>
                            <p className={styles.settingDescription}>
                                Новые объявления пользователей попадают в очередь
                                проверки перед публикацией в каталоге
                            </p>
                        </div>
                        <Switch
                            checked={productModerationEnabled}
                            onChange={handleTogglePremoderation}
                            disabled={isSaving}
                            aria-label="Премодерация новых товаров"
                        />
                    </div>

                    <div
                        className={cn(
                            styles.settingCard,
                            !productModerationEnabled && styles.settingCard_disabled,
                        )}
                    >
                        <div className={styles.settingText}>
                            <div className={styles.settingTitle}>
                                Повторная модерация при редактировании
                            </div>
                            <p className={styles.settingDescription}>
                                Опубликованные товары возвращаются на проверку
                                после изменения цены, фото или описания
                            </p>
                        </div>
                        <Switch
                            checked={
                                productModerationEnabled ? remoderateOnEdit : false
                            }
                            onChange={handleToggleRemoderate}
                            disabled={isSaving || !productModerationEnabled}
                            aria-label="Повторная модерация при редактировании"
                        />
                    </div>

                    <div className={styles.infoBox} role="note">
                        <span className={styles.infoIcon} aria-hidden="true">
                            i
                        </span>
                        <p className={styles.infoText}>
                            Объявления модераторов и администраторов публикуются без
                            предварительной проверки.
                        </p>
                    </div>

                    {error && (
                        <div className={styles.errorBox} role="alert">
                            {error}
                        </div>
                    )}
                </div>

                <div className={styles.footer}>
                    <Button
                        type="button"
                        view="secondary"
                        className={styles.footerButton}
                        onClick={handleClose}
                        isDisabled={isSaving}
                    >
                        Отмена
                    </Button>
                    <Button
                        type="button"
                        view="primary"
                        className={styles.footerButton}
                        onClick={handleSave}
                        isLoading={isSaving}
                    >
                        Сохранить
                    </Button>
                </div>
            </Popup>
        </>
    );
}
