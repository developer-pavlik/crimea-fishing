"use client";

import { useEffect, useId, useMemo, useState } from "react";
import cn from "clsx";
import {
    closestCenter,
    DndContext,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
} from "@dnd-kit/core";
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Swiper, SwiperSlide } from "swiper/react";
import { EffectFade, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/pagination";
import "swiper/css/effect-fade";
import { Button } from "@/components/ui/Button/Button";
import Popup from "@/components/ui/Popup/Popup";
import Switch from "@/components/ui/Switch/Switch";
import { pluralizeRu } from "@/lib/pluralize";
import {
    BANNER_SLOT_META,
    BANNER_STATUS_LABELS,
    formatBannerSchedule,
    getBannerStatus,
    type AdminBannerItem,
    type BannerSlot,
} from "@/types/admin-banners";
import CalendarIcon from "../../../public/icons/calendar.svg";
import DeleteIcon from "../../../public/icons/delete.svg";
import EditIcon from "../../../public/icons/edit.svg";
import ExternalLinkIcon from "../../../public/icons/external-link.svg";
import GripIcon from "../../../public/icons/grip.svg";
import LinkIcon from "../../../public/icons/link.svg";
import PlusIcon from "../../../public/icons/plus.svg";
import BannerFormModal from "./BannerFormModal";
import styles from "./AdminBanners.module.scss";

interface AdminBannersProps {
    initialBanners: AdminBannerItem[];
    initialNowMs: number;
}

type ModalState =
    | { open: false }
    | { open: true; mode: "create"; banner: null; key: string }
    | { open: true; mode: "edit"; banner: AdminBannerItem; key: string };

function sortBanners(items: AdminBannerItem[]): AdminBannerItem[] {
    return [...items].sort((a, b) => {
        if (a.slot !== b.slot) {
            return a.slot === "large" ? -1 : 1;
        }
        if (a.position !== b.position) {
            return a.position - b.position;
        }
        return a.createdAt.localeCompare(b.createdAt);
    });
}

function formatSlidesCount(count: number): string {
    return `${count} ${pluralizeRu(count, ["слайд", "слайда", "слайдов"])}`;
}

interface SlotPreviewProps {
    slot: BannerSlot;
    slides: AdminBannerItem[];
    isSelected: boolean;
    onSelect: () => void;
}

function SlotPreview({
    slot,
    slides,
    isSelected,
    onSelect,
}: SlotPreviewProps) {
    const meta = BANNER_SLOT_META[slot];
    const swiperKey = slides.map((item) => item.id).join(",");

    return (
        <div
            role="button"
            tabIndex={0}
            aria-pressed={isSelected}
            aria-label={`${meta.pluralLabel} (${meta.aspectLabel}), ${formatSlidesCount(slides.length)}`}
            className={cn(
                styles.previewSlot,
                slot === "large" ? styles.previewSlot_large : styles.previewSlot_small,
                { [styles.previewSlot_selected]: isSelected },
            )}
            onClick={onSelect}
            onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect();
                }
            }}
        >
            {slides.length === 0 ? (
                <div className={styles.previewEmpty}>
                    <span>Нет активных баннеров</span>
                </div>
            ) : slides.length === 1 ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                    src={slides[0].imageUrl}
                    alt={slides[0].alt}
                    className={styles.previewImage}
                />
            ) : (
                <Swiper
                    key={swiperKey}
                    className={styles.previewSwiper}
                    modules={[Pagination, EffectFade]}
                    effect="fade"
                    fadeEffect={{ crossFade: true }}
                    pagination={{ clickable: true }}
                    loop
                    speed={600}
                >
                    {slides.map((slide) => (
                        <SwiperSlide key={slide.id} className={styles.previewSwiperSlide}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={slide.imageUrl}
                                alt={slide.alt}
                                className={styles.previewImage}
                            />
                        </SwiperSlide>
                    ))}
                </Swiper>
            )}

            <div className={styles.previewBadge}>
                {meta.label} • {meta.aspectLabel} • {formatSlidesCount(slides.length)}
            </div>
        </div>
    );
}

interface SortableBannerRowProps {
    banner: AdminBannerItem;
    index: number;
    nowMs: number;
    isToggling: boolean;
    onToggleActive: (banner: AdminBannerItem, nextActive: boolean) => void;
    onEdit: (banner: AdminBannerItem) => void;
    onDelete: (banner: AdminBannerItem) => void;
}

function SortableBannerRow({
    banner,
    index,
    nowMs,
    isToggling,
    onToggleActive,
    onEdit,
    onDelete,
}: SortableBannerRowProps) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: banner.id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    const status = getBannerStatus(banner, nowMs);
    const scheduleLabel = formatBannerSchedule(banner.startsAt, banner.endsAt);

    return (
        <li
            ref={setNodeRef}
            style={style}
            className={cn(styles.bannerRow, {
                [styles.bannerRow_dragging]: isDragging,
                [styles.bannerRow_dimmed]: !banner.isActive,
            })}
        >
            <button
                type="button"
                className={styles.dragHandle}
                aria-label={`Перетащить баннер «${banner.alt}»`}
                {...attributes}
                {...listeners}
            >
                <GripIcon className={styles.gripIcon} aria-hidden="true" />
            </button>

            <span className={styles.rowIndex}>#{index + 1}</span>

            <div
                className={cn(
                    styles.rowThumb,
                    banner.slot === "large"
                        ? styles.rowThumb_large
                        : styles.rowThumb_small,
                )}
            >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={banner.imageUrl}
                    alt={banner.alt}
                    className={styles.rowThumbImg}
                />
            </div>

            <div className={styles.rowInfo}>
                <div className={styles.rowTitleLine}>
                    <span className={styles.rowTitle}>{banner.alt}</span>
                    <span
                        className={cn(
                            styles.statusBadge,
                            styles[`statusBadge_${status}`],
                        )}
                    >
                        <span className={styles.statusDot} aria-hidden="true" />
                        {BANNER_STATUS_LABELS[status]}
                    </span>
                </div>

                <div className={styles.rowMetaLine}>
                    <LinkIcon className={styles.metaIcon} aria-hidden="true" />
                    {banner.href ? (
                        <span className={styles.rowLinkText}>
                            {banner.href}
                            {banner.openInNewTab && (
                                <ExternalLinkIcon
                                    className={styles.externalIcon}
                                    aria-label="Открывается в новой вкладке"
                                />
                            )}
                        </span>
                    ) : (
                        <span className={styles.rowLinkMuted}>Без ссылки</span>
                    )}
                </div>

                <div className={styles.rowMetaLine}>
                    <CalendarIcon className={styles.metaIcon} aria-hidden="true" />
                    <span>{scheduleLabel}</span>
                </div>
            </div>

            <div className={styles.rowActions}>
                <Switch
                    checked={banner.isActive}
                    disabled={isToggling}
                    aria-label={`Показывать баннер «${banner.alt}»`}
                    onChange={(e) => onToggleActive(banner, e.target.checked)}
                />
                <button
                    type="button"
                    className={styles.iconActionBtn}
                    aria-label={`Редактировать баннер «${banner.alt}»`}
                    onClick={() => onEdit(banner)}
                >
                    <EditIcon className={styles.actionSvg} />
                </button>
                <button
                    type="button"
                    className={cn(styles.iconActionBtn, styles.iconActionBtn_danger)}
                    aria-label={`Удалить баннер «${banner.alt}»`}
                    onClick={() => onDelete(banner)}
                >
                    <DeleteIcon className={styles.actionSvg} />
                </button>
            </div>
        </li>
    );
}

export default function AdminBanners({
    initialBanners,
    initialNowMs,
}: AdminBannersProps) {
    const dndId = useId();
    const [banners, setBanners] = useState<AdminBannerItem[]>(() =>
        sortBanners(initialBanners),
    );
    const [activeSlot, setActiveSlot] = useState<BannerSlot>("large");
    const [nowMs, setNowMs] = useState<number>(initialNowMs);
    const [modalState, setModalState] = useState<ModalState>({ open: false });
    const [deleteTarget, setDeleteTarget] = useState<AdminBannerItem | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [togglingIds, setTogglingIds] = useState<Set<string>>(() => new Set());
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [statusMessage, setStatusMessage] = useState<string | null>(null);

    useEffect(() => {
        const timer = window.setInterval(() => {
            setNowMs(Date.now());
        }, 60_000);
        return () => window.clearInterval(timer);
    }, []);

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: { distance: 6 },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
    );

    const largeBanners = useMemo(
        () => banners.filter((item) => item.slot === "large"),
        [banners],
    );
    const smallBanners = useMemo(
        () => banners.filter((item) => item.slot === "small"),
        [banners],
    );

    const activeLargeBanners = useMemo(
        () => largeBanners.filter((item) => getBannerStatus(item, nowMs) === "active"),
        [largeBanners, nowMs],
    );
    const activeSmallBanners = useMemo(
        () => smallBanners.filter((item) => getBannerStatus(item, nowMs) === "active"),
        [smallBanners, nowMs],
    );

    const currentSlotBanners =
        activeSlot === "large" ? largeBanners : smallBanners;

    const showSuccess = (message: string) => {
        setErrorMessage(null);
        setStatusMessage(message);
    };

    const handleOpenCreate = () => {
        setErrorMessage(null);
        setStatusMessage(null);
        setModalState({
            open: true,
            mode: "create",
            banner: null,
            key: `create-${activeSlot}-${Date.now()}`,
        });
    };

    const handleOpenEdit = (banner: AdminBannerItem) => {
        setErrorMessage(null);
        setStatusMessage(null);
        setModalState({
            open: true,
            mode: "edit",
            banner,
            key: `edit-${banner.id}-${banner.updatedAt}`,
        });
    };

    const handleSaved = (saved: AdminBannerItem, previousSlot?: BannerSlot) => {
        setBanners((prev) => {
            const exists = prev.some((item) => item.id === saved.id);
            let next = exists
                ? prev.map((item) => (item.id === saved.id ? saved : item))
                : [...prev, saved];

            if (previousSlot && previousSlot !== saved.slot) {
                const oldSlotItems = next
                    .filter((item) => item.slot === previousSlot)
                    .sort((a, b) => a.position - b.position)
                    .map((item, idx) => ({ ...item, position: idx }));
                const otherItems = next.filter((item) => item.slot !== previousSlot);
                next = [...otherItems, ...oldSlotItems];
            }

            return sortBanners(next);
        });

        setActiveSlot(saved.slot);
        setModalState({ open: false });
        showSuccess(
            previousSlot
                ? "Изменения баннера сохранены."
                : "Баннер успешно добавлен.",
        );
    };

    const handleToggleActive = async (
        banner: AdminBannerItem,
        nextActive: boolean,
    ) => {
        setErrorMessage(null);
        setStatusMessage(null);

        setTogglingIds((prev) => new Set(prev).add(banner.id));
        setBanners((prev) =>
            prev.map((item) =>
                item.id === banner.id ? { ...item, isActive: nextActive } : item,
            ),
        );

        try {
            const response = await fetch(`/api/admin/banners/${banner.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isActive: nextActive }),
            });

            const data = (await response.json()) as {
                item?: AdminBannerItem;
                error?: string;
            };

            if (!response.ok || !data.item) {
                throw new Error(
                    data.error ?? "Не удалось изменить статус показа баннера.",
                );
            }

            setBanners((prev) =>
                sortBanners(
                    prev.map((item) => (item.id === banner.id ? data.item! : item)),
                ),
            );
        } catch (error) {
            setBanners((prev) =>
                prev.map((item) =>
                    item.id === banner.id
                        ? { ...item, isActive: banner.isActive }
                        : item,
                ),
            );
            setErrorMessage(
                error instanceof Error
                    ? error.message
                    : "Не удалось изменить статус показа баннера.",
            );
        } finally {
            setTogglingIds((prev) => {
                const next = new Set(prev);
                next.delete(banner.id);
                return next;
            });
        }
    };

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id) {
            return;
        }

        const slotItems = currentSlotBanners;
        const oldIndex = slotItems.findIndex((item) => item.id === active.id);
        const newIndex = slotItems.findIndex((item) => item.id === over.id);

        if (oldIndex === -1 || newIndex === -1) {
            return;
        }

        const reorderedSlot = arrayMove(slotItems, oldIndex, newIndex).map(
            (item, idx) => ({ ...item, position: idx }),
        );
        const previousBanners = banners;

        setErrorMessage(null);
        setStatusMessage(null);
        setBanners((prev) =>
            sortBanners([
                ...prev.filter((item) => item.slot !== activeSlot),
                ...reorderedSlot,
            ]),
        );

        try {
            const response = await fetch("/api/admin/banners/reorder", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    slot: activeSlot,
                    orderedIds: reorderedSlot.map((item) => item.id),
                }),
            });

            const data = (await response.json()) as {
                items?: AdminBannerItem[];
                error?: string;
            };

            if (!response.ok || !data.items) {
                throw new Error(
                    data.error ?? "Не удалось сохранить новый порядок баннеров.",
                );
            }

            setBanners((prev) =>
                sortBanners([
                    ...prev.filter((item) => item.slot !== activeSlot),
                    ...data.items!,
                ]),
            );
        } catch (error) {
            setBanners(previousBanners);
            setErrorMessage(
                error instanceof Error
                    ? error.message
                    : "Не удалось сохранить новый порядок баннеров.",
            );
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget || isDeleting) return;

        setIsDeleting(true);
        setErrorMessage(null);
        setStatusMessage(null);

        try {
            const response = await fetch(`/api/admin/banners/${deleteTarget.id}`, {
                method: "DELETE",
            });

            const data = (await response.json()) as {
                deletedId?: string;
                error?: string;
            };

            if (!response.ok) {
                throw new Error(data.error ?? "Не удалось удалить баннер.");
            }

            setBanners((prev) => {
                const filtered = prev.filter((item) => item.id !== deleteTarget.id);
                const compactedSlot = filtered
                    .filter((item) => item.slot === deleteTarget.slot)
                    .sort((a, b) => a.position - b.position)
                    .map((item, idx) => ({ ...item, position: idx }));
                const others = filtered.filter(
                    (item) => item.slot !== deleteTarget.slot,
                );
                return sortBanners([...others, ...compactedSlot]);
            });

            setDeleteTarget(null);
            setModalState({ open: false });
            showSuccess("Баннер удалён.");
        } catch (error) {
            setErrorMessage(
                error instanceof Error
                    ? error.message
                    : "Не удалось удалить баннер.",
            );
        } finally {
            setIsDeleting(false);
        }
    };

    const deleteConfirmPopup = (
        <Popup
            open={Boolean(deleteTarget)}
            unmountOnHide
            onClose={() => {
                if (!isDeleting) {
                    setDeleteTarget(null);
                }
            }}
            title="Удалить баннер?"
            classNames={{
                backdrop: styles.confirmBackdrop,
                popup: styles.confirmPopup,
            }}
        >
            <p className={styles.confirmText}>
                Баннер{" "}
                <strong>«{deleteTarget?.alt}»</strong> будет удалён без возможности
                восстановления.
            </p>
            <div className={styles.confirmActions}>
                <Button
                    className={styles.modalCancelBtn}
                    view="secondary"
                    size="s"
                    disabled={isDeleting}
                    onClick={() => setDeleteTarget(null)}
                >
                    Отмена
                </Button>
                <Button
                    className={styles.modalSaveBtn} 
                    view="negative"
                    size="s"
                    isLoading={isDeleting}
                    onClick={handleConfirmDelete}
                >
                    Удалить
                </Button>
            </div>
        </Popup>
    );

    return (
        <div className={styles.page}>
            <div className={styles.header}>
                <div>
                    <h1 className="adminPanel__title">Баннеры</h1>
                    <p className="adminPanel__description">
                        Управление рекламными слайдерами на главной странице
                    </p>
                </div>
                <Button className={styles.createButton} view="positive" size="s" onClick={handleOpenCreate}>
                    <span className={styles.buttonInner}>
                        <PlusIcon className={styles.buttonIcon} aria-hidden="true" />
                        <span>Добавить баннер</span>
                    </span>
                </Button>
            </div>

            {errorMessage && (
                <div className={styles.alertError} role="alert">
                    {errorMessage}
                </div>
            )}
            {statusMessage && (
                <div className={styles.alertSuccess} role="status">
                    {statusMessage}
                </div>
            )}

            <section className={styles.card} aria-label="Превью на главной странице">
                <div className={styles.previewHeader}>
                    <h2 className={styles.cardTitle}>Превью на главной странице</h2>
                    <span className={styles.cardHint}>
                        Нажмите на слот, чтобы перейти к его слайдам
                    </span>
                </div>

                <div className={styles.previewGrid}>
                    <SlotPreview
                        slot="large"
                        slides={activeLargeBanners}
                        isSelected={activeSlot === "large"}
                        onSelect={() => setActiveSlot("large")}
                    />
                    <SlotPreview
                        slot="small"
                        slides={activeSmallBanners}
                        isSelected={activeSlot === "small"}
                        onSelect={() => setActiveSlot("small")}
                    />
                </div>
            </section>

            <section className={styles.card} aria-label="Список баннеров">
                <div className={styles.listToolbar}>
                    <div className={styles.tabs} role="tablist" aria-label="Слоты баннеров">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeSlot === "large"}
                            className={cn(styles.tabButton, {
                                [styles.tabButton_active]: activeSlot === "large",
                            })}
                            onClick={() => setActiveSlot("large")}
                        >
                            <span>Крупные баннеры</span>
                            <span className={styles.tabRatio}>21:9</span>
                            <span className={styles.tabCount}>{largeBanners.length}</span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeSlot === "small"}
                            className={cn(styles.tabButton, {
                                [styles.tabButton_active]: activeSlot === "small",
                            })}
                            onClick={() => setActiveSlot("small")}
                        >
                            <span>Малые баннеры</span>
                            <span className={styles.tabRatio}>1:1</span>
                            <span className={styles.tabCount}>{smallBanners.length}</span>
                        </button>
                    </div>

                    <div className={styles.reorderHint}>
                        <GripIcon className={styles.reorderHintIcon} aria-hidden="true" />
                        <span>Перетаскивайте строки для изменения порядка показа</span>
                    </div>
                </div>

                {currentSlotBanners.length === 0 ? (
                    <div className={styles.emptyState}>
                        <p className={styles.emptyStateText}>
                            В слоте «{BANNER_SLOT_META[activeSlot].pluralLabel}» пока нет
                            баннеров.
                        </p>
                        <Button className={styles.createButton} view="positive" size="s" onClick={handleOpenCreate}>
                            Добавить первый баннер
                        </Button>
                    </div>
                ) : (
                    <DndContext
                        id={dndId}
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={handleDragEnd}
                    >
                        <SortableContext
                            items={currentSlotBanners.map((item) => item.id)}
                            strategy={verticalListSortingStrategy}
                        >
                            <ul className={styles.bannerList}>
                                {currentSlotBanners.map((banner, index) => (
                                    <SortableBannerRow
                                        key={banner.id}
                                        banner={banner}
                                        index={index}
                                        nowMs={nowMs}
                                        isToggling={togglingIds.has(banner.id)}
                                        onToggleActive={handleToggleActive}
                                        onEdit={handleOpenEdit}
                                        onDelete={(target) => setDeleteTarget(target)}
                                    />
                                ))}
                            </ul>
                        </SortableContext>
                    </DndContext>
                )}
            </section>

            {modalState.open ? (
                <BannerFormModal
                    key={modalState.key}
                    open={modalState.open}
                    mode={modalState.mode}
                    banner={modalState.banner}
                    defaultSlot={activeSlot}
                    onClose={() => {
                        if (!isDeleting) {
                            setModalState({ open: false });
                        }
                    }}
                    onSaved={handleSaved}
                    onRequestDelete={(target) => setDeleteTarget(target)}
                >
                    {deleteConfirmPopup}
                </BannerFormModal>
            ) : (
                deleteConfirmPopup
            )}
        </div>
    );
}
