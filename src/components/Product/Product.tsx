"use client";

import React, { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { deleteProduct, setProductHidden } from '@/actions/products'
import PopupConfirmDeleteProduct from '@/components/PopupConfirmDeleteProduct/PopupConfirmDeleteProduct'
import styles from './Product.module.scss'
import { Button } from '@/components/ui/Button/Button'
import Link from 'next/link'
import ProductSlider from '@/components/ProductSlider/ProductSlider'
import ProductFavoritesButton from '@/components/ProductFavoriteButton/ProductFavoriteButton'
import ProductConditionLabel from '@/components/ProductConditionLabel/ProductConditionLabel'
import ProductFreeBadge from '@/components/ProductFreeBadge/ProductFreeBadge'
import type { ProductCondition } from '@/types/product-form'
import type { ProductModerationStatus } from '@/types/product-moderation'
import cn from 'clsx'

import CategorySvgIcon from '@/components/CategorySvgIcon/CategorySvgIcon';
import ChatIcon from '../../../public/icons/chat.svg';
import CheckmarkIcon from '../../../public/icons/checkmark.svg';
import DeleteIcon from '../../../public/icons/delete.svg';
import EditIcon from '../../../public/icons/edit.svg';
import EyeIcon from '../../../public/icons/eye.svg';
import EyeOffIcon from '../../../public/icons/eye-off.svg';
import DefaultUserIcon from '../../../public/icons/fisherman.svg';
import LocationIcon from '../../../public/icons/location.svg';
import NextIcon from '../../../public/icons/next.svg';
import ShareIcon from '../../../public/icons/share.svg';
import StoreIcon from '../../../public/icons/store.svg';
import TruckIcon from '../../../public/icons/truck.svg';
import { formatPrice } from '@/lib/formatPrice';
import Backlink from '@/components/Backlink/Backlink';
import MobileProductHeader from '@/components/MobileProductHeader/MobileProductHeader';
import MobileProductActions from '@/components/MobileProductActions/MobileProductActions';


export interface ProductProps {
    id: string;
    title: string;
    price: number;
    condition: ProductCondition;
    category: { name: string; slug: string | null; icon?: string | null } | null;
    imagesUrl?: string[];
    description?: string | null;
    specifications?: Record<string, string>;
    deliveryMethods: { pickup: boolean; carrier: boolean };
    inFavorites: boolean;
    isAuthenticated: boolean;
    isOwner: boolean;
    canManage: boolean;
    moderationStatus: ProductModerationStatus;
    moderationReason?: string | null;
    isHidden: boolean;
    publishedAtLabel?: string | null;
    author:  {
        id: string;
        name: string;
        avatarUrl?: string | null;
        city?: string | null;
    };
}

const Product: React.FC<ProductProps> = ({ id, title, price, condition, category, description, specifications, deliveryMethods, author, imagesUrl, inFavorites, isAuthenticated, isOwner, canManage, moderationStatus, moderationReason, isHidden, publishedAtLabel }) => {
    const router = useRouter();
    const [isDeletePopupOpen, setIsDeletePopupOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string>();
    const [hidden, setHidden] = useState(isHidden);
    const [isTogglingHidden, setIsTogglingHidden] = useState(false);
    const [visibilityError, setVisibilityError] = useState<string | null>(null);
    const [isShareCopied, setIsShareCopied] = useState(false);
    const [isFavorite, setIsFavorite] = useState(inFavorites);
    const shareResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const canShowFavorites = isAuthenticated && ((moderationStatus === "approved" && !hidden) || isFavorite);
    const specificationEntries = specifications ? Object.entries(specifications) : [];
    const trimmedDescription = description?.trim();

    useEffect(() => {
        return () => {
            if (shareResetTimerRef.current) {
                clearTimeout(shareResetTimerRef.current);
            }
        };
    }, []);

    const showCopiedState = () => {
        setIsShareCopied(true);
        if (shareResetTimerRef.current) {
            clearTimeout(shareResetTimerRef.current);
        }
        shareResetTimerRef.current = setTimeout(() => {
            setIsShareCopied(false);
        }, 2000);
    };

    const handleShare = async () => {
        const shareUrl = window.location.href;

        if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
            try {
                await navigator.share({ title, url: shareUrl });
                return;
            } catch (error) {
                if (error instanceof DOMException && error.name === "AbortError") {
                    return;
                }
            }
        }

        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(shareUrl);
                showCopiedState();
                return;
            }
        } catch {
            // Fall through to legacy copy fallback
        }

        const textarea = document.createElement("textarea");
        textarea.value = shareUrl;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand("copy");
            showCopiedState();
        } finally {
            document.body.removeChild(textarea);
        }
    };

    const handleDelete = async () => {
        if (isDeleting) return;

        setIsDeleting(true);
        setDeleteError(undefined);

        try {
            const result = await deleteProduct(id);
            if (result.success) {
                setIsDeletePopupOpen(false);
                router.back();
                return;
            }

            const errorMessages = {
                unauthorized: "Требуется авторизация.",
                invalid_input: "Некорректный товар.",
                not_found: "Товар уже удалён или недоступен.",
                server_error: "Не удалось удалить товар. Попробуйте ещё раз.",
            } as const;
            setDeleteError(errorMessages[result.error]);
        } catch {
            setDeleteError("Не удалось удалить товар. Попробуйте ещё раз.");
        } finally {
            setIsDeleting(false);
        }
    };

    const openDeletePopup = () => {
        setDeleteError(undefined);
        setIsDeletePopupOpen(true);
    };

    const handleToggleHidden = async () => {
        if (isTogglingHidden) return;

        setIsTogglingHidden(true);
        setVisibilityError(null);

        try {
            const nextHidden = !hidden;
            const result = await setProductHidden(id, nextHidden);
            if (result.success) {
                setHidden(result.isHidden);
                router.refresh();
                return;
            }

            const errorMessages = {
                unauthorized: "Требуется авторизация.",
                invalid_input: "Некорректный товар.",
                not_found: "Товар не найден или недоступен.",
                server_error: "Не удалось изменить видимость. Попробуйте ещё раз.",
            } as const;
            setVisibilityError(errorMessages[result.error]);
        } catch {
            setVisibilityError("Не удалось изменить видимость. Попробуйте ещё раз.");
        } finally {
            setIsTogglingHidden(false);
        }
    };

    return (
        <div className={styles.product}>
            <MobileProductHeader
                productId={id}
                category={category}
                inFavorites={isFavorite}
                canShowFavorites={canShowFavorites}
                isShareCopied={isShareCopied}
                onShare={handleShare}
                onFavoriteChange={setIsFavorite}
            />
            <nav className={styles.topPanel} aria-label="Навигация">
                <Backlink variant="ghost" />
                {category && (
                    <>
                        <span className={styles.topPanelDivider} aria-hidden="true" />
                        {category.slug ? (
                            <Link href={`/catalog/${category.slug}`} className={styles.categoryLink}>
                                <CategorySvgIcon svg={category.icon} className={styles.categoryIcon} />
                                <span className={styles.categoryName}>{category.name}</span>
                                <NextIcon className={styles.categoryChevron} aria-hidden="true" />
                            </Link>
                        ) : (
                            <span className={styles.categoryStatic}>
                                <CategorySvgIcon svg={category.icon} className={styles.categoryIcon} />
                                <span className={styles.categoryName}>{category.name}</span>
                            </span>
                        )}
                    </>
                )}
            </nav>
            <div className={styles.content}>
                <div className={styles.main}>
                    {hidden && (
                        <div
                            className={cn(
                                styles.moderationBanner,
                                styles.moderationBannerHidden,
                            )}
                            role="status"
                        >
                            <div className={styles.moderationBannerTitle}>
                                Объявление скрыто
                            </div>
                            <p className={styles.moderationBannerText}>
                                Сейчас его не видят другие пользователи в каталоге, поиске и по прямой ссылке. Вы можете вернуть его в любой момент.
                            </p>
                        </div>
                    )}
                    {moderationStatus !== "approved" && (
                        <div
                            className={cn(
                                styles.moderationBanner,
                                moderationStatus === "pending"
                                    ? styles.moderationBannerPending
                                    : styles.moderationBannerRejected,
                            )}
                            role="status"
                        >
                            <div className={styles.moderationBannerTitle}>
                                {moderationStatus === "pending"
                                    ? "Объявление на модерации"
                                    : "Объявление отклонено"}
                            </div>
                            <p className={styles.moderationBannerText}>
                                {moderationStatus === "pending"
                                    ? "Сейчас оно видно только вам и модераторам. После проверки объявление появится в каталоге."
                                    : "Объявление скрыто из каталога. Отредактируйте его, чтобы отправить на повторную проверку."}
                            </p>
                            {moderationStatus === "rejected" && moderationReason && (
                                <p className={styles.moderationBannerReason}>
                                    Причина: {moderationReason}
                                </p>
                            )}
                            {moderationStatus === "rejected" && isOwner && (
                                <Link
                                    href={`/product/${id}/edit`}
                                    className={styles.moderationBannerLink}
                                >
                                    Исправить объявление
                                </Link>
                            )}
                        </div>
                    )}
                    <section className={cn(styles.card, styles.heroCard)}>
                        <div className={styles.heroMeta}>
                            <ProductConditionLabel
                                className={styles.conditionBadge}
                                condition={condition}
                            />
                            {publishedAtLabel && (
                                <span className={styles.publishedDate}>{publishedAtLabel}</span>
                            )}
                        </div>
                        <div className={styles.mobilePrice}>
                            {price === 0 ? (
                                <ProductFreeBadge size="md" />
                            ) : (
                                <div className={styles.price}>{formatPrice(price)} ₽</div>
                            )}
                        </div>
                        <h1 className={styles.title}>{title}</h1>
                        {imagesUrl && imagesUrl.length > 0 && (
                            <div className={styles.galleryWrapper}>
                                <ProductSlider imagesUrl={imagesUrl} />
                            </div>
                        )}
                    </section>
                    {specificationEntries.length > 0 && (
                        <section className={styles.card}>
                            <h2 className={styles.sectionTitle}>Характеристики</h2>
                            <dl className={styles.specifications}>
                                {specificationEntries.map(([key, value]) => (
                                    <div className={styles.specificationItem} key={key}>
                                        <dt className={styles.specificationName}>{key}</dt>
                                        <dd className={styles.specificationValue}>{value}</dd>
                                    </div>
                                ))}
                            </dl>
                        </section>
                    )}
                    {trimmedDescription && (
                        <section className={styles.card}>
                            <h2 className={styles.sectionTitle}>Описание</h2>
                            <div className={styles.description}>{trimmedDescription}</div>
                        </section>
                    )}
                </div>
                <aside className={styles.sidebar}>
                    <div className={cn(styles.sidebarCard, styles.sidebarCard_desktopOnly)}>
                        <div className={styles.sidebarPrice}>
                            {price === 0 ? (
                                <ProductFreeBadge size="lg" />
                            ) : (
                                <div className={styles.price}>{formatPrice(price)} ₽</div>
                            )}
                        </div>
                        <div className={styles.actions}>
                            {!isOwner && (
                                <Button view="primary" className={styles.actionButton}>
                                    <ChatIcon className={styles.actionIcon} />
                                    <span>Написать продавцу</span>
                                </Button>
                            )}
                            {isAuthenticated && canManage && (
                                <>
                                    <Button
                                        type="button"
                                        view="muted"
                                        className={styles.actionButton}
                                        disabled={isTogglingHidden}
                                        onClick={handleToggleHidden}
                                    >
                                        {hidden ? (
                                            <>
                                                <EyeIcon className={styles.actionIcon} />
                                                <span>Показать</span>
                                            </>
                                        ) : (
                                            <>
                                                <EyeOffIcon className={styles.actionIcon} />
                                                <span>Скрыть</span>
                                            </>
                                        )}
                                    </Button>
                                    <Button
                                        asLink
                                        href={`/product/${id}/edit`}
                                        view="muted"
                                        className={styles.actionButton}
                                    >
                                        <EditIcon className={styles.actionIcon} />
                                        <span>Редактировать</span>
                                    </Button>
                                    <Button
                                        view="negative-outline"
                                        className={styles.actionButton}
                                        onClick={openDeletePopup}
                                    >
                                        <DeleteIcon className={styles.actionIcon} />
                                        <span>Удалить</span>
                                    </Button>
                                    {visibilityError && (
                                        <p className={styles.actionError} role="alert">
                                            {visibilityError}
                                        </p>
                                    )}
                                </>
                            )}
                            <div
                                className={cn(styles.secondaryActions, {
                                    [styles.secondaryActions_single]: !canShowFavorites,
                                })}
                            >
                                {canShowFavorites && (
                                    <ProductFavoritesButton
                                        productId={id}
                                        isFavorite={isFavorite}
                                        variant="button"
                                        onFavoriteChange={setIsFavorite}
                                    />
                                )}
                                <Button
                                    view="secondary"
                                    className={styles.secondaryActionButton}
                                    onClick={handleShare}
                                >
                                    {isShareCopied ? (
                                        <>
                                            <CheckmarkIcon className={styles.secondaryActionIcon} />
                                            <span>Скопировано</span>
                                        </>
                                    ) : (
                                        <>
                                            <ShareIcon className={styles.secondaryActionIcon} />
                                            <span>Поделиться</span>
                                        </>
                                    )}
                                </Button>
                            </div>
                        </div>
                    </div>

                    <div className={styles.sidebarCard}>
                        <div className={styles.sellerLabel}>Продавец</div>
                        <Link href={`/user/${author.id}`} className={styles.seller}>
                            {author.avatarUrl ? (
                                <Image
                                    className={styles.sellerAvatar}
                                    src={author.avatarUrl}
                                    alt={`Аватар продавца ${author.name}`}
                                    width={48}
                                    height={48}
                                    unoptimized
                                />
                            ) : (
                                <div className={styles.sellerAvatar}>
                                    <DefaultUserIcon className={styles.sellerDefaultIcon} />
                                </div>
                            )}
                            <div className={styles.sellerInfo}>
                                <div className={styles.sellerName}>{author.name}</div>
                                {author.city?.trim() && (
                                    <div className={styles.location}>
                                        <LocationIcon className={styles.locationIcon} />
                                        <span>{author.city.trim()}</span>
                                    </div>
                                )}
                            </div>
                            <NextIcon className={styles.sellerChevron} aria-hidden="true" />
                        </Link>
                    </div>

                    <div className={styles.sidebarCard}>
                        <div className={styles.deliveryLabel}>Способ получения</div>
                        {deliveryMethods.pickup || deliveryMethods.carrier ? (
                            <ul className={styles.deliveryList}>
                                {deliveryMethods.pickup && (
                                    <li className={styles.deliveryItem}>
                                        <StoreIcon className={styles.deliveryIcon} aria-hidden="true" />
                                        <span className={styles.deliveryTitle}>Самовывоз</span>
                                    </li>
                                )}
                                {deliveryMethods.carrier && (
                                    <li className={styles.deliveryItem}>
                                        <TruckIcon className={styles.deliveryIcon} aria-hidden="true" />
                                        <span className={styles.deliveryTitle}>Транспортной компанией</span>
                                    </li>
                                )}
                            </ul>
                        ) : (
                            <p className={styles.deliveryEmpty}>Информацию о доставке уточняйте у продавца</p>
                        )}
                    </div>
                </aside>
            </div>
            <MobileProductActions
                productId={id}
                isAuthenticated={isAuthenticated}
                isOwner={isOwner}
                canManage={canManage}
                isHidden={hidden}
                isTogglingHidden={isTogglingHidden}
                onToggleHidden={handleToggleHidden}
                onDeleteClick={openDeletePopup}
            />
            {isAuthenticated && canManage && (
                <PopupConfirmDeleteProduct
                    open={isDeletePopupOpen}
                    setOpen={setIsDeletePopupOpen}
                    productTitle={title}
                    onConfirm={handleDelete}
                    isLoading={isDeleting}
                    error={deleteError}
                />
            )}
        </div>
    )
}

export default Product
