"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import cn from "clsx";
import CategorySvgIcon from "@/components/CategorySvgIcon/CategorySvgIcon";
import ProductFavoritesButton from "@/components/ProductFavoriteButton/ProductFavoriteButton";
import LeftArrowIcon from "../../../public/icons/left-arrow.svg";
import NextIcon from "../../../public/icons/next.svg";
import ShareIcon from "../../../public/icons/share.svg";
import CheckmarkIcon from "../../../public/icons/checkmark.svg";
import styles from "./MobileProductHeader.module.scss";

interface MobileProductHeaderProps {
    productId: string;
    category: { name: string; slug: string | null; icon?: string | null } | null;
    inFavorites: boolean;
    canShowFavorites: boolean;
    isShareCopied: boolean;
    onShare: () => void;
    onFavoriteChange?: (isFavorite: boolean) => void;
}

export default function MobileProductHeader({
    productId,
    category,
    inFavorites,
    canShowFavorites,
    isShareCopied,
    onShare,
    onFavoriteChange,
}: MobileProductHeaderProps) {
    const router = useRouter();

    const handleBack = () => {
        const fallbackHref = category?.slug ? `/catalog/${category.slug}` : "/";

        if (typeof window === "undefined" || window.history.length <= 1) {
            router.push(fallbackHref);
            return;
        }

        if (document.referrer) {
            try {
                const refOrigin = new URL(document.referrer).origin;
                const navEntry = performance.getEntriesByType("navigation")[0] as
                    | PerformanceNavigationTiming
                    | undefined;
                const isInitialLanding = navEntry?.name === window.location.href;

                if (refOrigin !== window.location.origin && isInitialLanding) {
                    router.push(fallbackHref);
                    return;
                }
            } catch {
                // Ignore malformed referrer URLs
            }
        }

        router.back();
    };

    return (
        <>
            <header className={styles.header}>
                <div className={styles.left}>
                    <button
                        type="button"
                        className={cn(styles.backButton, {
                            [styles.backButton_labeled]: !category,
                        })}
                        aria-label="Назад"
                        onClick={handleBack}
                    >
                        <LeftArrowIcon className={styles.icon} aria-hidden="true" />
                        {!category && <span className={styles.backLabel}>Назад</span>}
                    </button>

                    {category && (
                        <>
                            <span className={styles.divider} aria-hidden="true" />
                            {category.slug ? (
                                <Link
                                    href={`/catalog/${category.slug}`}
                                    className={styles.categoryLink}
                                >
                                    <CategorySvgIcon
                                        svg={category.icon}
                                        className={styles.categoryIcon}
                                    />
                                    <span className={styles.categoryName}>{category.name}</span>
                                    <NextIcon
                                        className={styles.categoryChevron}
                                        aria-hidden="true"
                                    />
                                </Link>
                            ) : (
                                <span className={styles.categoryStatic}>
                                    <CategorySvgIcon
                                        svg={category.icon}
                                        className={styles.categoryIcon}
                                    />
                                    <span className={styles.categoryName}>{category.name}</span>
                                </span>
                            )}
                        </>
                    )}
                </div>

                <div className={styles.actions}>
                    <button
                        type="button"
                        className={cn(styles.actionCircle, {
                            [styles.actionCircle_copied]: isShareCopied,
                        })}
                        aria-label={isShareCopied ? "Ссылка скопирована" : "Поделиться"}
                        onClick={onShare}
                    >
                        {isShareCopied ? (
                            <CheckmarkIcon className={styles.checkIcon} aria-hidden="true" />
                        ) : (
                            <ShareIcon className={styles.icon} aria-hidden="true" />
                        )}
                    </button>

                    {canShowFavorites && (
                        <ProductFavoritesButton
                            productId={productId}
                            isFavorite={inFavorites}
                            variant="circle"
                            onFavoriteChange={onFavoriteChange}
                        />
                    )}
                </div>
            </header>

            {isShareCopied && (
                <div className={styles.toast} role="status" aria-live="polite">
                    Ссылка скопирована
                </div>
            )}
        </>
    );
}
