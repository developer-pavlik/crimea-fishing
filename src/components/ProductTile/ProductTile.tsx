"use client";

import Image from 'next/image';
import type { Swiper as SwiperInstance } from 'swiper';
import { Pagination } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import { useRef, useState } from 'react';
import ProductTileMenu, { type ProductTileMenuItem } from '../ProductTileMenu/ProductTileMenu';
import ProductFavoriteButton from '../ProductFavoriteButton/ProductFavoriteButton';
import DefaultImgIcon from '../../../public/icons/empty-img.svg';

import Link from "next/link";
import cn from "clsx";
import styles from "./ProductTile.module.scss";
import 'swiper/css';
import 'swiper/css/pagination';


import PrevIcon from '../../../public/icons/prev.svg';
import NextIcon from '../../../public/icons/next.svg';
import ProductFreeBadge from '../ProductFreeBadge/ProductFreeBadge';
import DefaultUserIcon from '../../../public/icons/user.svg';
import { formatPrice } from '@/lib/formatPrice';
import type { ProductCondition } from '@/types/product-form';
import type { ProductModerationStatus } from '@/types/product-moderation';
import ProductConditionLabel from '../ProductConditionLabel/ProductConditionLabel';

const MODERATION_BADGE_LABELS: Record<ProductModerationStatus, string> = {
    pending: "На модерации",
    approved: "Опубликован",
    rejected: "Отклонено",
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

function formatTileDate(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    const day = date.getDate();
    const month = SHORT_MONTHS_RU[date.getMonth()];
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    return `${day} ${month}, ${hours}:${minutes}`;
}

export interface ProductTileSeller {
    name: string;
    photoUrl?: string | null;
}

export interface ProductTileProps {
    id: string;
    isFavorite: boolean;
    title: string;
    price: number;
    condition: ProductCondition;
    imagesUrl: string[];
    moderationStatus?: ProductModerationStatus;
    showApprovedBadge?: boolean;
    isHidden?: boolean;
    seller?: ProductTileSeller;
    createdAt?: string;
    className?: string;
    hideFavorite?: boolean;
    onCardClick?: () => void;
    menuItems?: ProductTileMenuItem[];
}

const ProductTile = ({
    id,
    isFavorite,
    title,
    price,
    condition,
    imagesUrl,
    moderationStatus,
    showApprovedBadge = false,
    isHidden = false,
    seller,
    createdAt,
    className,
    isAuthenticated,
    hideFavorite = false,
    onCardClick,
    menuItems,
}: ProductTileProps & { isAuthenticated: boolean }) => {

    const swiperRef = useRef<SwiperInstance | null>(null);
    const [favorite, setFavorite] = useState(isFavorite);

    const handleCardClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
        if (!onCardClick) {
            return;
        }
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
            return;
        }
        e.preventDefault();
        onCardClick();
    };

    const handleNavClick = (e: React.MouseEvent<HTMLButtonElement>, direction: 'prev' | 'next') => {
        e.preventDefault();
        e.stopPropagation();

        if (direction === 'prev') {
            swiperRef.current?.slidePrev();
        } else {
            swiperRef.current?.slideNext();
        }
    };

    return (
        <div className={styles.productTileWrapper}>
            <Link
                className={cn(styles.productTile, className)}
                href={`/product/${id}`}
                onClick={handleCardClick}
            >
                <div className={styles.imageWrapper}>
                    {imagesUrl.length > 0 ? (
                        <>
                            <Swiper
                                className={styles.slider}
                                modules={[Pagination]}
                                pagination={{ clickable: false }}
                                slidesPerView={1}
                                loop={true}
                                onSwiper={(swiper) => {
                                    swiperRef.current = swiper;
                                }}
                            >
                                {
                                    imagesUrl.map((imageUrl, index) => (
                                        <SwiperSlide key={index}>
                                            <Image
                                                src={imageUrl}
                                                alt={title}
                                                className={styles.image}
                                                fill
                                            />
                                        </SwiperSlide>
                                    ))
                                }
                            </Swiper>
                            {imagesUrl.length > 1 && (
                                <>
                                    <button className={styles.sliderButtonPrev} onClick={(event) => handleNavClick(event, 'prev')}>
                                        <PrevIcon className={styles.sliderButtonIcon} />
                                    </button>
                                    <button className={styles.sliderButtonNext} onClick={(event) => handleNavClick(event, 'next')}>
                                        <NextIcon className={styles.sliderButtonIcon} />
                                    </button>
                                </>
                            )}
                        </>
                    ) : (
                        <DefaultImgIcon className={styles.defaultImage} aria-hidden="true" />
                    )}
                </div>
                <div className={styles.content}>
                    <h3 className={styles.title}>{title}</h3>
                    {seller && (
                        <div className={styles.sellerRow}>
                            <div className={styles.sellerInfo}>
                                <span className={styles.sellerAvatar}>
                                    {seller.photoUrl ? (
                                        <Image
                                            src={seller.photoUrl}
                                            alt={seller.name}
                                            width={22}
                                            height={22}
                                            unoptimized
                                            className={styles.sellerAvatarImage}
                                        />
                                    ) : (
                                        <DefaultUserIcon
                                            className={styles.sellerAvatarFallback}
                                            aria-hidden="true"
                                        />
                                    )}
                                </span>
                                <span className={styles.sellerName}>
                                    {seller.name}
                                </span>
                            </div>
                            {createdAt && (
                                <span className={styles.createdAt}>
                                    {formatTileDate(createdAt)}
                                </span>
                            )}
                        </div>
                    )}
                    {price === 0 ? (
                        <ProductFreeBadge className={styles.freeBadge} />
                    ) : (
                        <span className={styles.price}>{formatPrice(price)} ₽</span>
                    )}
                </div>
            </Link>
            <div className={styles.topBadges}>
                <ProductConditionLabel condition={condition} />
                {(isHidden || (moderationStatus && (moderationStatus !== "approved" || showApprovedBadge))) && (
                    <div className={styles.statusBadges}>
                        {isHidden && (
                            <span className={styles.hiddenBadge}>
                                Скрыто
                            </span>
                        )}
                        {moderationStatus && (moderationStatus !== "approved" || showApprovedBadge) && (
                            <span
                                className={cn(
                                    styles.moderationBadge,
                                    moderationStatus === "pending"
                                        ? styles.moderationBadgePending
                                        : moderationStatus === "approved"
                                          ? styles.moderationBadgeApproved
                                          : styles.moderationBadgeRejected,
                                )}
                            >
                                {MODERATION_BADGE_LABELS[moderationStatus]}
                            </span>
                        )}
                    </div>
                )}
            </div>
            <ProductTileMenu items={menuItems} />
            {!hideFavorite && isAuthenticated && !isHidden && (!moderationStatus || moderationStatus === "approved") && (
                <ProductFavoriteButton
                    productId={id}
                    isFavorite={favorite}
                    className={styles.favoriteButton}
                    onFavoriteChange={setFavorite}
                />
            )}
        </div>
    );
};

export default ProductTile;
