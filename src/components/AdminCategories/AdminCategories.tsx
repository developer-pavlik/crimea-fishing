"use client";

import {
    useMemo,
    useRef,
    useState,
    type ChangeEvent,
    type FormEvent,
} from "react";
import Link from "next/link";
import cn from "clsx";
import CategorySvgIcon from "@/components/CategorySvgIcon/CategorySvgIcon";
import { Button } from "@/components/ui/Button/Button";
import FieldError from "@/components/ui/FieldError/FieldError";
import Popup from "@/components/ui/Popup/Popup";
import { pluralizeRu } from "@/lib/pluralize";
import {
    CATEGORY_DESCRIPTION_MAX_LENGTH,
    CATEGORY_ICON_MAX_BYTES,
    CATEGORY_NAME_MAX_LENGTH,
    CATEGORY_SLUG_MAX_LENGTH,
    decolorizeCategorySvg,
    sanitizeCategorySvg,
    transliterateToSlug,
    validateAdminCategoryPayload,
    type AdminCategoryFieldErrors,
    type AdminCategoryItem,
} from "@/types/admin-categories";
import DeleteIcon from "../../../public/icons/delete.svg";
import ExternalLinkIcon from "../../../public/icons/external-link.svg";
import PlusIcon from "../../../public/icons/plus.svg";
import ResetIcon from "../../../public/icons/reset.svg";
import styles from "./AdminCategories.module.scss";

interface AdminCategoriesProps {
    initialCategories: AdminCategoryItem[];
}

interface CategoryFormState {
    name: string;
    slug: string;
    icon: string | null;
    description: string;
}

type PendingNavigation =
    | { type: "select"; categoryId: string }
    | { type: "create" };

interface CategoryApiResponse {
    item?: AdminCategoryItem;
    error?: string;
    fieldErrors?: AdminCategoryFieldErrors;
}

function createEmptyFormState(): CategoryFormState {
    return {
        name: "",
        slug: "",
        icon: null,
        description: "",
    };
}

function formStateFromCategory(category: AdminCategoryItem): CategoryFormState {
    return {
        name: category.name,
        slug: category.slug ?? "",
        icon: category.icon ?? null,
        description: category.description ?? "",
    };
}

function sortCategories(items: AdminCategoryItem[]): AdminCategoryItem[] {
    return [...items].sort((a, b) => {
        const nameCmp = a.name.localeCompare(b.name, "ru", { sensitivity: "base" });
        if (nameCmp !== 0) return nameCmp;
        return a.id.localeCompare(b.id);
    });
}

function formatProductsCount(count: number): string {
    return `${count} ${pluralizeRu(count, ["товар", "товара", "товаров"])}`;
}

function formatCategoriesCount(count: number): string {
    return `${count} ${pluralizeRu(count, ["категория", "категории", "категорий"])}`;
}

function formatLinkedProductsGenitive(count: number): string {
    return `${count} ${pluralizeRu(count, [
        "привязанного товара",
        "привязанных товаров",
        "привязанных товаров",
    ])}`;
}

export default function AdminCategories({
    initialCategories,
}: AdminCategoriesProps) {
    const [categories, setCategories] = useState<AdminCategoryItem[]>(() =>
        sortCategories(initialCategories),
    );
    const [mode, setMode] = useState<"edit" | "create">(
        initialCategories.length > 0 ? "edit" : "create",
    );
    const [selectedId, setSelectedId] = useState<string | null>(
        initialCategories[0]?.id ?? null,
    );
    const [form, setForm] = useState<CategoryFormState>(() =>
        initialCategories[0]
            ? formStateFromCategory(initialCategories[0])
            : createEmptyFormState(),
    );
    const [isSlugTouched, setIsSlugTouched] = useState(false);

    const [fieldErrors, setFieldErrors] = useState<AdminCategoryFieldErrors>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [statusMessage, setStatusMessage] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    const [isDeletePopupOpen, setIsDeletePopupOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const [pendingNavigation, setPendingNavigation] =
        useState<PendingNavigation | null>(null);

    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const selectedCategory = useMemo(
        () =>
            mode === "edit" && selectedId
                ? (categories.find((item) => item.id === selectedId) ?? null)
                : null,
        [categories, mode, selectedId],
    );

    const totalProductsCount = useMemo(
        () => categories.reduce((sum, item) => sum + item.productsCount, 0),
        [categories],
    );

    const isDirty = useMemo(() => {
        if (mode === "create") {
            return (
                form.name.trim() !== "" ||
                form.slug.trim() !== "" ||
                form.icon !== null ||
                form.description.trim() !== ""
            );
        }

        if (!selectedCategory) {
            return false;
        }

        return (
            form.name !== selectedCategory.name ||
            form.slug !== (selectedCategory.slug ?? "") ||
            (form.icon ?? null) !== (selectedCategory.icon ?? null) ||
            form.description !== (selectedCategory.description ?? "")
        );
    }, [form, mode, selectedCategory]);

    const clearFeedback = () => {
        setFieldErrors({});
        setFormError(null);
        setStatusMessage(null);
    };

    const applyNavigation = (target: PendingNavigation) => {
        clearFeedback();
        setIsSlugTouched(false);

        if (target.type === "create") {
            setMode("create");
            setForm(createEmptyFormState());
            return;
        }

        const nextCategory = categories.find((item) => item.id === target.categoryId);
        if (!nextCategory) {
            return;
        }

        setMode("edit");
        setSelectedId(nextCategory.id);
        setForm(formStateFromCategory(nextCategory));
    };

    const requestNavigation = (target: PendingNavigation) => {
        if (isSaving || isDeleting) {
            return;
        }

        if (
            target.type === "select" &&
            mode === "edit" &&
            selectedId === target.categoryId
        ) {
            return;
        }

        if (target.type === "create" && mode === "create") {
            return;
        }

        if (isDirty) {
            setPendingNavigation(target);
            return;
        }

        applyNavigation(target);
    };

    const handleConfirmDiscardChanges = () => {
        if (!pendingNavigation) {
            return;
        }
        const target = pendingNavigation;
        setPendingNavigation(null);
        applyNavigation(target);
    };

    const handleNameChange = (event: ChangeEvent<HTMLInputElement>) => {
        const nextName = event.target.value;
        setStatusMessage(null);
        setFormError(null);
        setFieldErrors((prev) => ({
            ...prev,
            name: undefined,
            ...(mode === "create" && !isSlugTouched ? { slug: undefined } : {}),
        }));
        setForm((prev) => ({
            ...prev,
            name: nextName,
            slug:
                mode === "create" && !isSlugTouched
                    ? transliterateToSlug(nextName)
                    : prev.slug,
        }));
    };

    const handleSlugChange = (event: ChangeEvent<HTMLInputElement>) => {
        const nextSlug = event.target.value;
        setIsSlugTouched(true);
        setStatusMessage(null);
        setFormError(null);
        setFieldErrors((prev) => ({ ...prev, slug: undefined }));
        setForm((prev) => ({ ...prev, slug: nextSlug }));
    };

    const handleGenerateSlug = () => {
        const generated = transliterateToSlug(form.name);
        setStatusMessage(null);
        setFormError(null);
        setFieldErrors((prev) => ({ ...prev, slug: undefined }));
        setForm((prev) => ({ ...prev, slug: generated }));
        setIsSlugTouched(true);
    };

    const handleDescriptionChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
        const nextDescription = event.target.value;
        setStatusMessage(null);
        setFormError(null);
        setFieldErrors((prev) => ({ ...prev, description: undefined }));
        setForm((prev) => ({ ...prev, description: nextDescription }));
    };

    const handleOpenSvgPicker = () => {
        fileInputRef.current?.click();
    };

    const handleSvgFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = "";

        if (!file) {
            return;
        }

        setStatusMessage(null);
        setFormError(null);

        const isSvgType =
            file.type === "image/svg+xml" ||
            file.name.toLowerCase().endsWith(".svg");

        if (!isSvgType) {
            setFieldErrors((prev) => ({
                ...prev,
                icon: "Можно загружать только SVG-файлы.",
            }));
            return;
        }

        if (file.size > CATEGORY_ICON_MAX_BYTES) {
            setFieldErrors((prev) => ({
                ...prev,
                icon: "Размер SVG-файла не должен превышать 64 КБ.",
            }));
            return;
        }

        try {
            const rawText = await file.text();
            const sanitized = sanitizeCategorySvg(rawText);

            if (!sanitized.ok) {
                setFieldErrors((prev) => ({
                    ...prev,
                    icon: sanitized.error,
                }));
                return;
            }

            const decolorizedIcon = sanitized.value
                ? decolorizeCategorySvg(sanitized.value)
                : null;

            setFieldErrors((prev) => ({ ...prev, icon: undefined }));
            setForm((prev) => ({ ...prev, icon: decolorizedIcon }));
        } catch {
            setFieldErrors((prev) => ({
                ...prev,
                icon: "Не удалось прочитать SVG-файл.",
            }));
        }
    };

    const handleClearIcon = () => {
        setStatusMessage(null);
        setFormError(null);
        setFieldErrors((prev) => ({ ...prev, icon: undefined }));
        setForm((prev) => ({ ...prev, icon: null }));
    };

    const handleResetForm = () => {
        clearFeedback();
        setIsSlugTouched(false);

        if (mode === "edit" && selectedCategory) {
            setForm(formStateFromCategory(selectedCategory));
            return;
        }

        if (categories.length > 0) {
            const fallbackId =
                selectedId && categories.some((item) => item.id === selectedId)
                    ? selectedId
                    : categories[0].id;
            const target = categories.find((item) => item.id === fallbackId);
            if (target) {
                setMode("edit");
                setSelectedId(target.id);
                setForm(formStateFromCategory(target));
                return;
            }
        }

        setForm(createEmptyFormState());
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (isSaving || isDeleting) {
            return;
        }

        clearFeedback();

        const validation = validateAdminCategoryPayload({
            name: form.name,
            slug: form.slug,
            icon: form.icon,
            description: form.description,
        });

        if (!validation.ok) {
            setFieldErrors(validation.fieldErrors);
            setFormError(validation.error);
            return;
        }

        setIsSaving(true);

        try {
            const isCreate = mode === "create";
            const endpoint = isCreate
                ? "/api/admin/categories"
                : `/api/admin/categories/${selectedCategory?.id}`;

            if (!isCreate && !selectedCategory) {
                setFormError("Выберите категорию для редактирования.");
                return;
            }

            const response = await fetch(endpoint, {
                method: isCreate ? "POST" : "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(validation.data),
            });

            const data = (await response.json().catch(() => ({}))) as CategoryApiResponse;

            if (!response.ok || !data.item) {
                if (data.fieldErrors) {
                    setFieldErrors(data.fieldErrors);
                }
                setFormError(
                    data.error ??
                        (isCreate
                            ? "Не удалось создать категорию."
                            : "Не удалось сохранить изменения."),
                );
                return;
            }

            const savedCategory = data.item;

            setCategories((prev) => {
                const exists = prev.some((item) => item.id === savedCategory.id);
                const next = exists
                    ? prev.map((item) =>
                          item.id === savedCategory.id ? savedCategory : item,
                      )
                    : [...prev, savedCategory];
                return sortCategories(next);
            });

            setMode("edit");
            setSelectedId(savedCategory.id);
            setForm(formStateFromCategory(savedCategory));
            setIsSlugTouched(false);
            setStatusMessage(
                isCreate
                    ? `Категория «${savedCategory.name}» создана.`
                    : "Изменения сохранены.",
            );
        } catch {
            setFormError("Ошибка сети. Проверьте подключение и попробуйте ещё раз.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleOpenDeletePopup = () => {
        if (!selectedCategory || isSaving || isDeleting) {
            return;
        }
        setDeleteError(null);
        setIsDeletePopupOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!selectedCategory || isDeleting) {
            return;
        }

        setIsDeleting(true);
        setDeleteError(null);

        try {
            const response = await fetch(
                `/api/admin/categories/${selectedCategory.id}`,
                { method: "DELETE" },
            );

            const data = (await response.json().catch(() => ({}))) as {
                id?: string;
                error?: string;
            };

            if (!response.ok) {
                setDeleteError(data.error ?? "Не удалось удалить категорию.");
                return;
            }

            const remaining = categories.filter(
                (item) => item.id !== selectedCategory.id,
            );
            setCategories(remaining);
            setIsDeletePopupOpen(false);
            clearFeedback();
            setIsSlugTouched(false);

            if (remaining.length > 0) {
                setMode("edit");
                setSelectedId(remaining[0].id);
                setForm(formStateFromCategory(remaining[0]));
            } else {
                setMode("create");
                setSelectedId(null);
                setForm(createEmptyFormState());
            }

            setStatusMessage(`Категория «${selectedCategory.name}» удалена.`);
        } catch {
            setDeleteError("Ошибка сети. Не удалось удалить категорию.");
        } finally {
            setIsDeleting(false);
        }
    };

    const descriptionLength = form.description.length;
    const activeCatalogHref =
        mode === "edit" && selectedCategory?.slug
            ? `/catalog/${selectedCategory.slug}`
            : null;

    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <div>
                    <h1 className="adminPanel__title">Категории</h1>
                    <p className="adminPanel__description">
                        Управление структурой каталога
                    </p>
                </div>
                <Button
                    className={styles.createButton}
                    type="button"
                    view="positive"
                    onClick={() => requestNavigation({ type: "create" })}
                    isDisabled={mode === "create" || isSaving || isDeleting}
                >
                    <span className={styles.buttonInner}>
                        <PlusIcon className={styles.buttonIcon} />
                        <span>Новая категория</span>
                    </span>
                </Button>
            </header>

            <div className={styles.workspace}>
                <section
                    className={styles.listCard}
                    aria-label="Список категорий каталога"
                >
                    <div className={styles.listBody}>
                        {categories.length === 0 ? (
                            <div className={styles.emptyList}>
                                Категорий пока нет. Создайте первую категорию справа.
                            </div>
                        ) : (
                            <ul className={styles.categoryList}>
                                {categories.map((category) => {
                                    const isActive =
                                        mode === "edit" && selectedId === category.id;

                                    return (
                                        <li key={category.id}>
                                            <button
                                                type="button"
                                                className={cn(styles.categoryItem, {
                                                    [styles.categoryItem_active]: isActive,
                                                })}
                                                aria-current={isActive ? "true" : undefined}
                                                onClick={() =>
                                                    requestNavigation({
                                                        type: "select",
                                                        categoryId: category.id,
                                                    })
                                                }
                                            >
                                                <span className={styles.categoryItemLeft}>
                                                    <CategorySvgIcon
                                                        svg={category.icon}
                                                        className={cn(styles.categoryIcon, {
                                                            [styles.categoryIcon_active]: isActive,
                                                        })}
                                                    />
                                                    <span className={styles.categoryName}>
                                                        {category.name}
                                                    </span>
                                                </span>
                                                <span
                                                    className={cn(styles.countBadge, {
                                                        [styles.countBadge_active]: isActive,
                                                    })}
                                                >
                                                    {category.productsCount}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>

                    <footer className={styles.listFooter}>
                        Всего {formatCategoriesCount(categories.length)} ·{" "}
                        {formatProductsCount(totalProductsCount)}
                    </footer>
                </section>

                <section
                    className={styles.editorCard}
                    aria-label={
                        mode === "create"
                            ? "Создание категории"
                            : "Редактирование категории"
                    }
                >
                    <div className={styles.editorTop}>
                        <div className={styles.editorHeader}>
                            <div className={styles.breadcrumb}>
                                Каталог /{" "}
                                {mode === "create"
                                    ? "Новая категория"
                                    : (selectedCategory?.name ?? "")}
                            </div>
                            <h2 className={styles.editorTitle}>
                                {mode === "create"
                                    ? "Новая категория"
                                    : (selectedCategory?.name ?? "")}
                            </h2>
                            {mode === "edit" && selectedCategory && (
                                <div className={styles.editorMeta}>
                                    <span className={styles.metaBadge}>
                                        {formatProductsCount(selectedCategory.productsCount)}
                                    </span>
                                    {activeCatalogHref && (
                                        <Link
                                            href={activeCatalogHref}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={styles.catalogLink}
                                        >
                                            <span>Открыть в каталоге</span>
                                            <ExternalLinkIcon
                                                className={styles.catalogLinkIcon}
                                            />
                                        </Link>
                                    )}
                                </div>
                            )}
                        </div>

                        <form className={styles.form} onSubmit={handleSubmit} noValidate>
                            <div className={styles.field}>
                                <label
                                    htmlFor="category-name"
                                    className={styles.label}
                                >
                                    Название <span className={styles.required}>*</span>
                                </label>
                                <input
                                    id="category-name"
                                    type="text"
                                    className={cn(styles.input, {
                                        [styles.input_error]: Boolean(fieldErrors.name),
                                    })}
                                    value={form.name}
                                    onChange={handleNameChange}
                                    maxLength={CATEGORY_NAME_MAX_LENGTH}
                                    placeholder="Например, Удилища"
                                    aria-invalid={Boolean(fieldErrors.name) || undefined}
                                    disabled={isSaving || isDeleting}
                                />
                                {fieldErrors.name && (
                                    <FieldError text={fieldErrors.name} />
                                )}
                            </div>

                            <div className={styles.field}>
                                <label
                                    htmlFor="category-slug"
                                    className={styles.label}
                                >
                                    Slug (URL) <span className={styles.required}>*</span>
                                </label>
                                <div className={styles.slugRow}>
                                    <div
                                        className={cn(styles.slugInputGroup, {
                                            [styles.slugInputGroup_error]: Boolean(
                                                fieldErrors.slug,
                                            ),
                                        })}
                                    >
                                        <span className={styles.slugPrefix}>
                                            /catalog/
                                        </span>
                                        <input
                                            id="category-slug"
                                            type="text"
                                            className={styles.slugInput}
                                            value={form.slug}
                                            onChange={handleSlugChange}
                                            maxLength={CATEGORY_SLUG_MAX_LENGTH}
                                            placeholder="udilishcha"
                                            autoCapitalize="none"
                                            autoCorrect="off"
                                            spellCheck={false}
                                            aria-invalid={
                                                Boolean(fieldErrors.slug) || undefined
                                            }
                                            disabled={isSaving || isDeleting}
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        className={styles.generateButton}
                                        onClick={handleGenerateSlug}
                                        disabled={
                                            isSaving ||
                                            isDeleting ||
                                            !form.name.trim()
                                        }
                                    >
                                        <ResetIcon className={styles.generateIcon} />
                                        <span>Сгенерировать</span>
                                    </button>
                                </div>
                                {fieldErrors.slug && (
                                    <FieldError text={fieldErrors.slug} />
                                )}
                            </div>

                            <div className={styles.field}>
                                <span className={styles.label}>
                                    Иконка категории (SVG)
                                </span>
                                <div className={styles.iconRow}>
                                    <div
                                        className={cn(styles.iconPreview, {
                                            [styles.iconPreview_empty]: !form.icon,
                                        })}
                                    >
                                        <CategorySvgIcon
                                            svg={form.icon}
                                            className={styles.iconPreviewSvg}
                                        />
                                    </div>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept=".svg,image/svg+xml"
                                        className={styles.hiddenFileInput}
                                        onChange={handleSvgFileChange}
                                        tabIndex={-1}
                                    />
                                    <button
                                        type="button"
                                        className={styles.uploadButton}
                                        onClick={handleOpenSvgPicker}
                                        disabled={isSaving || isDeleting}
                                    >
                                        Загрузить SVG
                                    </button>
                                    <button
                                        type="button"
                                        className={styles.clearIconButton}
                                        onClick={handleClearIcon}
                                        disabled={
                                            !form.icon || isSaving || isDeleting
                                        }
                                    >
                                        Очистить
                                    </button>
                                </div>
                                {fieldErrors.icon && (
                                    <FieldError text={fieldErrors.icon} />
                                )}
                            </div>

                            <div className={styles.field}>
                                <label
                                    htmlFor="category-description"
                                    className={styles.label}
                                >
                                    Описание
                                </label>
                                <textarea
                                    id="category-description"
                                    className={cn(styles.textarea, {
                                        [styles.textarea_error]: Boolean(
                                            fieldErrors.description,
                                        ),
                                    })}
                                    rows={3}
                                    maxLength={CATEGORY_DESCRIPTION_MAX_LENGTH}
                                    value={form.description}
                                    onChange={handleDescriptionChange}
                                    placeholder="Краткое описание категории для меню каталога"
                                    aria-invalid={
                                        Boolean(fieldErrors.description) || undefined
                                    }
                                    disabled={isSaving || isDeleting}
                                />
                                <div className={styles.textareaFooter}>
                                    <div className={styles.textareaError}>
                                        {fieldErrors.description && (
                                            <FieldError text={fieldErrors.description} />
                                        )}
                                    </div>
                                    <span className={styles.charCounter}>
                                        {descriptionLength} /{" "}
                                        {CATEGORY_DESCRIPTION_MAX_LENGTH}
                                    </span>
                                </div>
                            </div>

                            {formError && (
                                <div className={styles.errorBanner} role="alert">
                                    {formError}
                                </div>
                            )}

                            {statusMessage && !formError && (
                                <div className={styles.successBanner} role="status">
                                    {statusMessage}
                                </div>
                            )}

                            <div className={styles.formActions}>
                                {mode === "edit" ? (
                                    <button
                                        type="button"
                                        className={styles.resetLinkButton}
                                        onClick={handleResetForm}
                                        disabled={!isDirty || isSaving || isDeleting}
                                    >
                                        Сбросить
                                    </button>
                                ) : (
                                    categories.length > 0 && (
                                        <button
                                            type="button"
                                            className={styles.resetLinkButton}
                                            onClick={handleResetForm}
                                            disabled={isSaving || isDeleting}
                                        >
                                            Отмена
                                        </button>
                                    )
                                )}

                                <Button
                                    className={styles.submitButton}
                                    type="submit"
                                    view="primary"
                                    isLoading={isSaving}
                                    isDisabled={
                                        isDeleting || (mode === "edit" && !isDirty)
                                    }
                                >
                                    {mode === "create"
                                        ? "Создать категорию"
                                        : "Сохранить изменения"}
                                </Button>
                            </div>
                        </form>
                    </div>

                    {mode === "edit" && selectedCategory && (
                        <div className={styles.dangerZone}>
                            <div className={styles.dangerInfo}>
                                <h3 className={styles.dangerTitle}>Опасная зона</h3>
                                <p className={styles.dangerText}>
                                    Удаление категории безвозвратно удалит её из каталога.{" "}
                                    {selectedCategory.productsCount > 0
                                        ? `У ${formatLinkedProductsGenitive(selectedCategory.productsCount)} категория будет сброшена (товары останутся на сайте без категории).`
                                        : "Привязанных товаров нет."}
                                </p>
                            </div>
                            <Button
                                className={styles.deleteButton}
                                type="button"
                                view="negative"
                                onClick={handleOpenDeletePopup}
                                isDisabled={isSaving || isDeleting}
                            >
                                <span className={styles.buttonInner}>
                                    <DeleteIcon className={styles.buttonIcon} />
                                    <span>Удалить категорию</span>
                                </span>
                            </Button>
                        </div>
                    )}
                </section>
            </div>

            <Popup
                open={isDeletePopupOpen}
                onClose={() => {
                    if (!isDeleting) {
                        setIsDeletePopupOpen(false);
                    }
                }}
                title="Удалить категорию?"
                className={styles.confirmPopup}
            >
                <p className={styles.popupMessage}>
                    Вы действительно хотите удалить категорию «
                    <strong>{selectedCategory?.name}</strong>»?
                </p>
                <p className={styles.popupWarning}>
                    {selectedCategory && selectedCategory.productsCount > 0
                        ? `У ${formatLinkedProductsGenitive(selectedCategory.productsCount)} категория будет сброшена. Это действие нельзя отменить.`
                        : "Это действие нельзя будет отменить."}
                </p>
                {deleteError && (
                    <div className={styles.errorBanner} role="alert">
                        {deleteError}
                    </div>
                )}
                <div className={styles.popupActions}>
                    <Button
                        type="button"
                        view="secondary"
                        isDisabled={isDeleting}
                        onClick={() => setIsDeletePopupOpen(false)}
                    >
                        Отмена
                    </Button>
                    <Button
                        type="button"
                        view="negative"
                        isLoading={isDeleting}
                        onClick={handleConfirmDelete}
                    >
                        Удалить категорию
                    </Button>
                </div>
            </Popup>

            <Popup
                open={pendingNavigation !== null}
                onClose={() => setPendingNavigation(null)}
                title="Несохранённые изменения"
                className={styles.confirmPopup}
            >
                <p className={styles.popupMessage}>
                    В текущей форме есть несохранённые изменения. Если переключиться
                    сейчас, они будут потеряны.
                </p>
                <div className={styles.popupActions}>
                    <Button
                        type="button"
                        view="secondary"
                        onClick={() => setPendingNavigation(null)}
                    >
                        Остаться
                    </Button>
                    <Button
                        type="button"
                        view="negative"
                        onClick={handleConfirmDiscardChanges}
                    >
                        Сбросить изменения
                    </Button>
                </div>
            </Popup>
        </div>
    );
}
