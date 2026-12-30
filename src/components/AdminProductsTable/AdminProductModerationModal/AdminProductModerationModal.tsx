'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import cn from 'clsx';
import Popup from '@/components/ui/Popup/Popup';
import { Button } from '@/components/ui/Button/Button';
import Textarea from '@/components/ui/Textarea/Textarea';
import ProductConditionLabel from '@/components/ProductConditionLabel/ProductConditionLabel';
import ProductFreeBadge from '@/components/ProductFreeBadge/ProductFreeBadge';
import { formatPrice } from '@/lib/formatPrice';
import {
    MAX_MODERATION_REASON_LENGTH,
    type AdminProductGridItem,
} from '@/types/admin-products';
import type { ProductModerationStatus } from '@/types/product-moderation';
import DefaultImgIcon from '../../../../public/icons/empty-img.svg';
import DefaultUserIcon from '../../../../public/icons/user.svg';
import LocationIcon from '../../../../public/icons/location.svg';
import ExternalLinkIcon from '../../../../public/icons/external-link.svg';
import DeleteIcon from '../../../../public/icons/delete.svg';
import styles from './AdminProductModerationModal.module.scss';

export interface AdminProductModerationModalProps {
    open: boolean;
    product: AdminProductGridItem | null;
    initialRejectMode?: boolean;
    isModerating?: boolean;
    moderationError?: string | null;
    onClose: () => void;
    onApprove: (product: AdminProductGridItem) => void;
    onReject: (product: AdminProductGridItem, reason: string) => void;
    onRequestDelete: (product: AdminProductGridItem) => void;
}

const STATUS_LABELS: Record<ProductModerationStatus, string> = {
    pending: 'На модерации',
    approved: 'Опубликовано',
    rejected: 'Отклонено',
};

const SHORT_MONTHS_RU = [
    'янв',
    'фев',
    'мар',
    'апр',
    'мая',
    'июн',
    'июл',
    'авг',
    'сен',
    'окт',
    'ноя',
    'дек',
];

function formatDate(value: string | null): string {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';

    const day = date.getDate();
    const month = SHORT_MONTHS_RU[date.getMonth()];
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${day} ${month} ${year}, ${hours}:${minutes}`;
}

export default function AdminProductModerationModal({
    open,
    product,
    initialRejectMode = false,
    isModerating = false,
    moderationError = null,
    onClose,
    onApprove,
    onReject,
    onRequestDelete,
}: AdminProductModerationModalProps) {
    const [activeImageIndex, setActiveImageIndex] = useState(0);
    const [isRejectFormOpen, setIsRejectFormOpen] = useState(initialRejectMode);
    const [rejectReason, setRejectReason] = useState(
        product?.moderationReason ?? '',
    );

    if (!product) {
        return null;
    }

    const images = product.imagesUrl ?? [];
    const safeImageIndex =
        images.length > 0 ? Math.min(activeImageIndex, images.length - 1) : 0;
    const currentImage = images[safeImageIndex] ?? null;
    const specEntries = Object.entries(product.specifications ?? {});

    const handleClose = () => {
        if (isModerating) return;
        onClose();
    };

    const handleRejectSubmit = (event: React.FormEvent) => {
        event.preventDefault();
        if (isModerating) return;
        onReject(product, rejectReason);
    };

    return (
        <Popup
            open={open}
            onClose={handleClose}
            title={
                <div className={styles.headerTitleBlock}>
                    <div className={styles.headerBadges}>
                        <span
                            className={cn(
                                styles.statusBadge,
                                styles[`statusBadge_${product.moderationStatus}`],
                            )}
                        >
                            {STATUS_LABELS[product.moderationStatus]}
                        </span>
                        {product.isHidden && (
                            <span
                                className={cn(
                                    styles.statusBadge,
                                    styles.statusBadge_hidden,
                                )}
                            >
                                Скрыто
                            </span>
                        )}
                        <ProductConditionLabel condition={product.condition} />
                        {product.categoryName ? (
                            <span className={styles.categoryBadge}>
                                {product.categoryName}
                            </span>
                        ) : (
                            <span className={styles.categoryBadge_empty}>
                                Без категории
                            </span>
                        )}
                    </div>
                    <h2 className={styles.productTitle}>{product.title}</h2>
                    <span className={styles.productMeta}>
                        ID: {product.id} · Создано {formatDate(product.createdAt)}
                    </span>
                </div>
            }
            className={styles.modal}
            classNames={{
                header: styles.modalHeader,
                content: styles.modalContent,
            }}
        >
            <div className={styles.scrollBody}>
                <div className={styles.topSection}>
                    <div className={styles.gallery}>
                        <div className={styles.mainImageBox}>
                            {currentImage ? (
                                <Image
                                    src={currentImage}
                                    alt={product.title}
                                    fill
                                    className={styles.mainImage}
                                />
                            ) : (
                                <DefaultImgIcon
                                    className={styles.emptyImageIcon}
                                    aria-hidden="true"
                                />
                            )}
                        </div>
                        {images.length > 1 && (
                            <div className={styles.thumbs}>
                                {images.map((url, index) => (
                                    <button
                                        key={`${url}-${index}`}
                                        type="button"
                                        className={cn(
                                            styles.thumbButton,
                                            index === safeImageIndex &&
                                                styles.thumbButton_active,
                                        )}
                                        onClick={() => setActiveImageIndex(index)}
                                        aria-label={`Фото ${index + 1}`}
                                    >
                                        <Image
                                            src={url}
                                            alt=""
                                            fill
                                            className={styles.thumbImage}
                                        />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className={styles.summary}>
                        <div className={styles.priceBlock}>
                            {product.price === 0 ? (
                                <ProductFreeBadge size="md" />
                            ) : (
                                <span className={styles.price}>
                                    {formatPrice(product.price)} ₽
                                </span>
                            )}
                        </div>

                        <div className={styles.infoCard}>
                            <div className={styles.infoCardLabel}>Продавец</div>
                            <Link
                                href={`/user/${product.seller.id}`}
                                target="_blank"
                                className={styles.sellerRow}
                            >
                                <div className={styles.sellerAvatar}>
                                    {product.seller.photoUrl ? (
                                        <Image
                                            src={product.seller.photoUrl}
                                            alt={product.seller.name}
                                            width={36}
                                            height={36}
                                            unoptimized
                                            className={styles.sellerAvatarImage}
                                        />
                                    ) : (
                                        <DefaultUserIcon
                                            className={styles.sellerAvatarFallback}
                                        />
                                    )}
                                </div>
                                <div className={styles.sellerDetails}>
                                    <span className={styles.sellerName}>
                                        {product.seller.name}
                                    </span>
                                    {product.seller.city?.trim() && (
                                        <span className={styles.sellerCity}>
                                            <LocationIcon
                                                className={styles.cityIcon}
                                                aria-hidden="true"
                                            />
                                            {product.seller.city.trim()}
                                        </span>
                                    )}
                                </div>
                            </Link>
                        </div>

                        <div className={styles.infoCard}>
                            <div className={styles.infoCardLabel}>Способ получения</div>
                            <div className={styles.deliveryText}>
                                {product.deliveryMethods.pickup &&
                                product.deliveryMethods.carrier
                                    ? 'Самовывоз, транспортная компания'
                                    : product.deliveryMethods.pickup
                                      ? 'Самовывоз'
                                      : product.deliveryMethods.carrier
                                        ? 'Транспортная компания'
                                        : 'Не указан'}
                            </div>
                        </div>

                        {(product.moderatedAt || product.moderationReason) && (
                            <div className={styles.infoCard}>
                                <div className={styles.infoCardLabel}>
                                    Последняя модерация
                                </div>
                                <div className={styles.moderationHistoryText}>
                                    {product.moderatedByName
                                        ? `${product.moderatedByName} · `
                                        : ''}
                                    {formatDate(product.moderatedAt)}
                                </div>
                                {product.moderationReason && (
                                    <div className={styles.moderationReasonBox}>
                                        <strong>Причина:</strong>{' '}
                                        {product.moderationReason}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {product.description && (
                    <div className={styles.section}>
                        <h3 className={styles.sectionTitle}>Описание</h3>
                        <p className={styles.description}>{product.description}</p>
                    </div>
                )}

                {specEntries.length > 0 && (
                    <div className={styles.section}>
                        <h3 className={styles.sectionTitle}>Характеристики</h3>
                        <div className={styles.specsList}>
                            {specEntries.map(([key, value]) => (
                                <div key={key} className={styles.specRow}>
                                    <span className={styles.specKey}>{key}</span>
                                    <span className={styles.specValue}>{value}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {isRejectFormOpen && (
                    <form
                        className={styles.rejectForm}
                        onSubmit={handleRejectSubmit}
                    >
                        <Textarea
                            label="Причина отклонения (необязательно)"
                            placeholder="Укажите, что нужно исправить продавцу..."
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            maxLength={MAX_MODERATION_REASON_LENGTH}
                            rows={3}
                            disabled={isModerating}
                        />
                        <div className={styles.rejectFormActions}>
                            <Button
                                type="button"
                                view="secondary"
                                onClick={() => setIsRejectFormOpen(false)}
                                isDisabled={isModerating}
                            >
                                Отмена
                            </Button>
                            <Button
                                type="submit"
                                view="negative"
                                isLoading={isModerating}
                            >
                                Подтвердить отклонение
                            </Button>
                        </div>
                    </form>
                )}

                {moderationError && (
                    <div className={styles.errorBox} role="alert">
                        {moderationError}
                    </div>
                )}
            </div>

            <div className={styles.footer}>
                <div className={styles.footerSecondary}>
                    <Button
                        asLink
                        href={`/product/${product.id}`}
                        target="_blank"
                        view="secondary"
                        className={styles.iconActionButton}
                    >
                        <ExternalLinkIcon
                            className={styles.actionIcon}
                            aria-hidden="true"
                        />
                        <span>Открыть на сайте</span>
                    </Button>
                    <Button
                        type="button"
                        view="secondary"
                        className={cn(
                            styles.iconActionButton,
                            styles.deleteActionButton,
                        )}
                        onClick={() => onRequestDelete(product)}
                        isDisabled={isModerating}
                    >
                        <DeleteIcon
                            className={styles.actionIcon}
                            aria-hidden="true"
                        />
                        <span>Удалить</span>
                    </Button>
                </div>

                <div className={styles.footerPrimary}>
                    {!isRejectFormOpen && (
                        <Button
                            type="button"
                            view="negative"
                            onClick={() => setIsRejectFormOpen(true)}
                            isDisabled={isModerating}
                        >
                            {product.moderationStatus === 'rejected'
                                ? 'Изменить причину'
                                : 'Отклонить'}
                        </Button>
                    )}
                    {product.moderationStatus !== 'approved' && (
                        <Button
                            type="button"
                            view="positive"
                            onClick={() => onApprove(product)}
                            isLoading={isModerating && !isRejectFormOpen}
                            isDisabled={isModerating && isRejectFormOpen}
                        >
                            Одобрить
                        </Button>
                    )}
                </div>
            </div>
        </Popup>
    );
}
