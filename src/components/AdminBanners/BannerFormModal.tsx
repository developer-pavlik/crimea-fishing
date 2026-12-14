"use client";

import {
    useRef,
    useState,
    type ChangeEvent,
    type DragEvent,
    type FormEvent,
    type ReactNode,
} from "react";
import cn from "clsx";
import { Button } from "@/components/ui/Button/Button";
import Checkbox from "@/components/ui/Checkbox/Checkbox";
import FieldError from "@/components/ui/FieldError/FieldError";
import Popup from "@/components/ui/Popup/Popup";
import Switch from "@/components/ui/Switch/Switch";
import {
    BANNER_ALT_MAX_LENGTH,
    BANNER_HREF_MAX_LENGTH,
    BANNER_IMAGE_MAX_BYTES,
    BANNER_SLOT_META,
    isoToMoscowDateInput,
    isoToMoscowTimeInput,
    validateAdminBannerPayload,
    type AdminBannerFieldErrors,
    type AdminBannerItem,
    type BannerSlot,
} from "@/types/admin-banners";
import DeleteIcon from "../../../public/icons/delete.svg";
import LinkIcon from "../../../public/icons/link.svg";
import UploadIcon from "../../../public/icons/upload.svg";
import styles from "./AdminBanners.module.scss";

const ACCEPTED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

interface BannerFormModalProps {
    open: boolean;
    mode: "create" | "edit";
    banner: AdminBannerItem | null;
    defaultSlot: BannerSlot;
    onClose: () => void;
    onSaved: (saved: AdminBannerItem, previousSlot?: BannerSlot) => void;
    onRequestDelete: (banner: AdminBannerItem) => void;
    children?: ReactNode;
}

interface BannerApiResponse {
    item?: AdminBannerItem;
    error?: string;
    fieldErrors?: AdminBannerFieldErrors;
}

interface ImageUploadApiResponse {
    images?: Array<
        | { success: true; url: string; displayUrl: string }
        | { success: false; error: string }
    >;
    error?: string;
}

export default function BannerFormModal({
    open,
    mode,
    banner,
    defaultSlot,
    onClose,
    onSaved,
    onRequestDelete,
    children,
}: BannerFormModalProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [slot, setSlot] = useState<BannerSlot>(banner?.slot ?? defaultSlot);
    const [imageUrl, setImageUrl] = useState<string>(banner?.imageUrl ?? "");
    const [alt, setAlt] = useState<string>(banner?.alt ?? "");
    const [href, setHref] = useState<string>(banner?.href ?? "");
    const [openInNewTab, setOpenInNewTab] = useState<boolean>(
        banner?.openInNewTab ?? false,
    );
    const [isActive, setIsActive] = useState<boolean>(banner?.isActive ?? true);
    const [startsDate, setStartsDate] = useState<string>(
        isoToMoscowDateInput(banner?.startsAt ?? null),
    );
    const [startsTime, setStartsTime] = useState<string>(
        isoToMoscowTimeInput(banner?.startsAt ?? null),
    );
    const [endsDate, setEndsDate] = useState<string>(
        isoToMoscowDateInput(banner?.endsAt ?? null),
    );
    const [endsTime, setEndsTime] = useState<string>(
        isoToMoscowTimeInput(banner?.endsAt ?? null),
    );

    const [isUploading, setIsUploading] = useState(false);
    const [isDraggingFile, setIsDraggingFile] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [fieldErrors, setFieldErrors] = useState<AdminBannerFieldErrors>({});
    const [formError, setFormError] = useState<string | null>(null);

    const slotMeta = BANNER_SLOT_META[slot];

    const clearFieldError = (field: keyof AdminBannerFieldErrors) => {
        setFieldErrors((prev) => {
            if (!prev[field]) return prev;
            const next = { ...prev };
            delete next[field];
            return next;
        });
    };

    const uploadFile = async (file: File) => {
        if (!ACCEPTED_MIME_TYPES.has(file.type)) {
            setFieldErrors((prev) => ({
                ...prev,
                imageUrl: "Поддерживаются только изображения JPG, PNG или WebP.",
            }));
            return;
        }

        if (file.size > BANNER_IMAGE_MAX_BYTES) {
            setFieldErrors((prev) => ({
                ...prev,
                imageUrl: "Размер изображения не должен превышать 32 МБ.",
            }));
            return;
        }

        setIsUploading(true);
        clearFieldError("imageUrl");
        setFormError(null);

        try {
            const formData = new FormData();
            formData.append("image", file);

            const response = await fetch("/api/image-upload", {
                method: "POST",
                body: formData,
            });

            const data = (await response.json()) as ImageUploadApiResponse;
            const first = data.images?.[0];

            if (!response.ok || !first || !first.success) {
                const message =
                    (first && !first.success ? first.error : null) ??
                    data.error ??
                    "Не удалось загрузить изображение.";
                setFieldErrors((prev) => ({ ...prev, imageUrl: message }));
                return;
            }

            setImageUrl(first.displayUrl || first.url);
        } catch {
            setFieldErrors((prev) => ({
                ...prev,
                imageUrl: "Ошибка сети при загрузке изображения. Попробуйте ещё раз.",
            }));
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            void uploadFile(file);
        }
    };

    const handleDrop = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setIsDraggingFile(false);
        if (isUploading) return;
        const file = event.dataTransfer.files?.[0];
        if (file) {
            void uploadFile(file);
        }
    };

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        if (isSaving || isUploading) return;

        setFormError(null);

        const startsAtValue = startsDate
            ? startsTime
                ? `${startsDate}T${startsTime}`
                : startsDate
            : null;
        const endsAtValue = endsDate
            ? endsTime
                ? `${endsDate}T${endsTime}`
                : endsDate
            : null;

        const rawPayload = {
            slot,
            imageUrl,
            alt,
            href,
            openInNewTab,
            isActive,
            startsAt: startsAtValue,
            endsAt: endsAtValue,
        };

        const validation = validateAdminBannerPayload(rawPayload);
        if (!validation.ok) {
            setFieldErrors(validation.fieldErrors);
            return;
        }

        setFieldErrors({});
        setIsSaving(true);

        try {
            const url =
                mode === "edit" && banner
                    ? `/api/admin/banners/${banner.id}`
                    : "/api/admin/banners";
            const method = mode === "edit" ? "PATCH" : "POST";

            const response = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(rawPayload),
            });

            const data = (await response.json()) as BannerApiResponse;

            if (!response.ok || !data.item) {
                if (data.fieldErrors) {
                    setFieldErrors(data.fieldErrors);
                }
                setFormError(
                    data.error ?? "Не удалось сохранить баннер. Попробуйте ещё раз.",
                );
                return;
            }

            onSaved(data.item, banner?.slot);
        } catch {
            setFormError("Ошибка сети при сохранении баннера. Попробуйте ещё раз.");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Popup
            open={open}
            onClose={() => {
                if (!isSaving && !isUploading) {
                    onClose();
                }
            }}
            className={styles.modalPopup}
            classNames={{
                header: styles.modalHeader,
                content: styles.modalContent,
            }}
            title={
                <span className={styles.modalTitleWrap}>
                    <span>
                        {mode === "edit" ? "Редактирование баннера" : "Новый баннер"}
                    </span>
                    <span className={styles.modalFormatBadge}>
                        {slotMeta.label} • {slotMeta.aspectLabel}
                    </span>
                </span>
            }
        >
            <form className={styles.modalForm} onSubmit={handleSubmit} noValidate>
                <div className={styles.formSection}>
                    <span className={styles.fieldLabel}>Формат баннера</span>
                    <div className={styles.formatToggle} role="radiogroup" aria-label="Формат баннера">
                        <button
                            type="button"
                            role="radio"
                            aria-checked={slot === "large"}
                            className={cn(styles.formatOption, {
                                [styles.formatOption_active]: slot === "large",
                            })}
                            onClick={() => {
                                setSlot("large");
                                clearFieldError("slot");
                            }}
                        >
                            <span className={styles.formatIconWide} aria-hidden="true" />
                            <span>Крупный (21:9)</span>
                        </button>
                        <button
                            type="button"
                            role="radio"
                            aria-checked={slot === "small"}
                            className={cn(styles.formatOption, {
                                [styles.formatOption_active]: slot === "small",
                            })}
                            onClick={() => {
                                setSlot("small");
                                clearFieldError("slot");
                            }}
                        >
                            <span className={styles.formatIconSquare} aria-hidden="true" />
                            <span>Малый (1:1)</span>
                        </button>
                    </div>
                    {fieldErrors.slot && <FieldError text={fieldErrors.slot} />}
                </div>

                <div className={styles.formSection}>
                    <span className={styles.fieldLabel}>
                        Изображение <span className={styles.requiredMark}>*</span>
                    </span>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className={styles.hiddenFileInput}
                        onChange={handleFileChange}
                    />

                    {imageUrl ? (
                        <div
                            className={cn(styles.imagePreviewBox, {
                                [styles.imagePreviewBox_small]: slot === "small",
                                [styles.imagePreviewBox_dragging]: isDraggingFile,
                            })}
                            onDragOver={(e) => {
                                e.preventDefault();
                                setIsDraggingFile(true);
                            }}
                            onDragLeave={() => setIsDraggingFile(false)}
                            onDrop={handleDrop}
                        >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={imageUrl}
                                alt={alt || "Превью баннера"}
                                className={styles.imagePreviewImg}
                            />
                            <div className={styles.imagePreviewActions}>
                                <button
                                    type="button"
                                    className={styles.replaceImageBtn}
                                    disabled={isUploading}
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    <UploadIcon className={styles.replaceImageIcon} aria-hidden="true" />
                                    <span>{isUploading ? "Загрузка..." : "Заменить"}</span>
                                </button>
                                <button
                                    type="button"
                                    className={styles.removeImageBtn}
                                    disabled={isUploading}
                                    aria-label="Удалить изображение"
                                    onClick={() => setImageUrl("")}
                                >
                                    <DeleteIcon className={styles.smallSvgIcon} />
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div
                            role="button"
                            tabIndex={0}
                            className={cn(styles.imageDropzone, {
                                [styles.imageDropzone_dragging]: isDraggingFile,
                                [styles.imageDropzone_error]: Boolean(fieldErrors.imageUrl),
                            })}
                            onClick={() => !isUploading && fileInputRef.current?.click()}
                            onKeyDown={(e) => {
                                if ((e.key === "Enter" || e.key === " ") && !isUploading) {
                                    e.preventDefault();
                                    fileInputRef.current?.click();
                                }
                            }}
                            onDragOver={(e) => {
                                e.preventDefault();
                                setIsDraggingFile(true);
                            }}
                            onDragLeave={() => setIsDraggingFile(false)}
                            onDrop={handleDrop}
                        >
                            <UploadIcon className={styles.dropzoneIcon} aria-hidden="true" />
                            <span className={styles.dropzoneTitle}>
                                {isUploading
                                    ? "Загружаем изображение..."
                                    : "Нажмите для выбора или перетащите изображение сюда"}
                            </span>
                        </div>
                    )}

                    <p className={styles.fieldHint}>
                        Формат {slotMeta.aspectLabel} (рекомендуемый размер{" "}
                        {slotMeta.recommendedSize}). JPG, PNG или WebP до 32 МБ
                    </p>
                    {fieldErrors.imageUrl && <FieldError text={fieldErrors.imageUrl} />}
                </div>

                <div className={styles.formSection}>
                    <label className={styles.fieldLabel} htmlFor="banner-alt-input">
                        Название и alt-текст <span className={styles.requiredMark}>*</span>
                    </label>
                    <input
                        id="banner-alt-input"
                        type="text"
                        maxLength={BANNER_ALT_MAX_LENGTH}
                        value={alt}
                        placeholder="Например, Осенняя распродажа спиннингов"
                        className={cn(styles.textInput, {
                            [styles.textInput_error]: Boolean(fieldErrors.alt),
                        })}
                        onChange={(e) => {
                            setAlt(e.target.value);
                            clearFieldError("alt");
                        }}
                    />
                    {fieldErrors.alt && <FieldError text={fieldErrors.alt} />}
                </div>

                <div className={styles.formSection}>
                    <label className={styles.fieldLabel} htmlFor="banner-href-input">
                        Ссылка при клике
                    </label>
                    <div
                        className={cn(styles.linkInputWrap, {
                            [styles.linkInputWrap_error]: Boolean(fieldErrors.href),
                        })}
                    >
                        <LinkIcon className={styles.linkInputIcon} aria-hidden="true" />
                        <input
                            id="banner-href-input"
                            type="text"
                            maxLength={BANNER_HREF_MAX_LENGTH}
                            value={href}
                            placeholder="/catalog/spinningi"
                            className={styles.linkInput}
                            onChange={(e) => {
                                setHref(e.target.value);
                                clearFieldError("href");
                            }}
                        />
                    </div>
                    {fieldErrors.href && <FieldError text={fieldErrors.href} />}
                    <div className={styles.checkboxRow}>
                        <Checkbox
                            label="Открывать в новой вкладке"
                            checked={openInNewTab}
                            onChange={(e) => setOpenInNewTab(e.target.checked)}
                        />
                    </div>
                </div>

                <div className={styles.scheduleSection}>
                    <span className={styles.sectionSubtitle}>Показ и расписание</span>
                    <div className={styles.switchRow}>
                        <span className={styles.switchLabel}>Показывать на сайте</span>
                        <Switch
                            checked={isActive}
                            aria-label="Показывать на сайте"
                            onChange={(e) => setIsActive(e.target.checked)}
                        />
                    </div>

                    <div className={styles.scheduleGrid}>
                        <div className={styles.dateField}>
                            <label className={styles.dateLabel} htmlFor="banner-starts-at">
                                Начало показа
                            </label>
                            <div className={styles.dateTimeRow}>
                                <input
                                    id="banner-starts-at"
                                    type="date"
                                    aria-label="Дата начала показа"
                                    value={startsDate}
                                    className={cn(styles.dateInput, {
                                        [styles.textInput_error]: Boolean(fieldErrors.startsAt),
                                    })}
                                    onChange={(e) => {
                                        const nextDate = e.target.value;
                                        setStartsDate(nextDate);
                                        if (!nextDate) {
                                            setStartsTime("");
                                        } else if (!startsTime) {
                                            setStartsTime("00:00");
                                        }
                                        clearFieldError("startsAt");
                                        clearFieldError("endsAt");
                                    }}
                                />
                                <input
                                    id="banner-starts-at-time"
                                    type="time"
                                    aria-label="Время начала показа"
                                    value={startsTime}
                                    disabled={!startsDate}
                                    className={cn(styles.timeInput, {
                                        [styles.textInput_error]: Boolean(fieldErrors.startsAt),
                                    })}
                                    onChange={(e) => {
                                        setStartsTime(e.target.value);
                                        clearFieldError("startsAt");
                                        clearFieldError("endsAt");
                                    }}
                                />
                            </div>
                            {fieldErrors.startsAt && <FieldError text={fieldErrors.startsAt} />}
                        </div>

                        <div className={styles.dateField}>
                            <label className={styles.dateLabel} htmlFor="banner-ends-at">
                                Окончание показа
                            </label>
                            <div className={styles.dateTimeRow}>
                                <input
                                    id="banner-ends-at"
                                    type="date"
                                    aria-label="Дата окончания показа"
                                    value={endsDate}
                                    min={startsDate || undefined}
                                    className={cn(styles.dateInput, {
                                        [styles.textInput_error]: Boolean(fieldErrors.endsAt),
                                    })}
                                    onChange={(e) => {
                                        const nextDate = e.target.value;
                                        setEndsDate(nextDate);
                                        if (!nextDate) {
                                            setEndsTime("");
                                        } else if (!endsTime) {
                                            setEndsTime("23:59");
                                        }
                                        clearFieldError("endsAt");
                                    }}
                                />
                                <input
                                    id="banner-ends-at-time"
                                    type="time"
                                    aria-label="Время окончания показа"
                                    value={endsTime}
                                    disabled={!endsDate}
                                    min={
                                        startsDate && endsDate === startsDate && startsTime
                                            ? startsTime
                                            : undefined
                                    }
                                    className={cn(styles.timeInput, {
                                        [styles.textInput_error]: Boolean(fieldErrors.endsAt),
                                    })}
                                    onChange={(e) => {
                                        setEndsTime(e.target.value);
                                        clearFieldError("endsAt");
                                    }}
                                />
                            </div>
                            {fieldErrors.endsAt && <FieldError text={fieldErrors.endsAt} />}
                        </div>
                    </div>

                    <p className={styles.fieldHint}>
                        Оставьте пустым для бессрочного показа. Время указывается по МСК.
                    </p>
                </div>

                {formError && (
                    <div className={styles.formErrorBanner} role="alert">
                        {formError}
                    </div>
                )}

                <div className={styles.modalFooter}>
                    <div>
                        {mode === "edit" && banner && (
                            <button
                                type="button"
                                className={styles.modalDeleteBtn}
                                disabled={isSaving || isUploading}
                                onClick={() => onRequestDelete(banner)}
                            >
                                <DeleteIcon className={styles.smallSvgIcon} />
                                <span>Удалить</span>
                            </button>
                        )}
                    </div>
                    <div className={styles.modalFooterActions}>
                        <Button
                            className={styles.modalCancelBtn}
                            view="secondary"
                            size="s"
                            disabled={isSaving || isUploading}
                            onClick={onClose}
                        >
                            Отмена
                        </Button>
                        <Button
                            className={styles.modalSaveBtn}
                            type="submit"
                            view="primary"
                            size="s"
                            isLoading={isSaving}
                            isDisabled={isUploading}
                        >
                            Сохранить
                        </Button>
                    </div>
                </div>
            </form>
            {children}
        </Popup>
    );
}
