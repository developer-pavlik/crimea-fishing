"use client";

import { useState, useTransition } from "react";
import { setFavorite } from "@/actions/favorites";
import { Button } from "@/components/ui/Button/Button";
import styles from './ProductFavoriteButton.module.scss'
import FavoritesIcon from '../../../public/icons/heart.svg';
import cn from "clsx";

interface ProductFavoriteButtonProps {
    productId: string;
    isFavorite: boolean;
    variant?: "icon" | "button" | "circle";
    className?: string;
    onFavoriteChange?: (isFavorite: boolean) => void;
}

const ProductFavoriteButton = ({
    productId,
    isFavorite,
    variant = "icon",
    className,
    onFavoriteChange,
}: ProductFavoriteButtonProps) => {
    const [isPending, startTransition] = useTransition();
    const [prevIsFavorite, setPrevIsFavorite] = useState(isFavorite);
    const [favorite, setFavoriteState] = useState(isFavorite);
    const [error, setError] = useState<string | null>(null);

    if (prevIsFavorite !== isFavorite) {
        setPrevIsFavorite(isFavorite);
        setFavoriteState(isFavorite);
    }

    const handleClick = () => {
        const nextIsFavorite = !favorite;
        setError(null);

        startTransition(async () => {
            try {
                const result = await setFavorite(productId, nextIsFavorite);

                if (!result.success) {
                    setError(
                        result.error === "unauthorized"
                            ? "Войдите, чтобы изменить избранное."
                            : result.error === "product_not_found"
                              ? "Этот товар больше недоступен."
                              : "Не удалось изменить избранное.",
                    );
                    return;
                }

                setFavoriteState(nextIsFavorite);
                onFavoriteChange?.(nextIsFavorite);
            } catch {
                setError("Не удалось изменить избранное. Попробуйте ещё раз.");
            }
        });
    };

    if (variant === "button") {
        return (
            <div className={cn(styles.favoriteActionRoot, className)}>
                <Button
                    view="secondary"
                    className={cn(styles.favoriteActionButton, {
                        [styles.favoriteActionButton_active]: favorite,
                    })}
                    aria-pressed={favorite}
                    aria-busy={isPending}
                    isDisabled={isPending}
                    onClick={handleClick}
                >
                    <FavoritesIcon className={styles.favoriteActionIcon} />
                    <span>{favorite ? "В избранном" : "В избранное"}</span>
                </Button>
                {error && <span className={styles.favoriteError} role="alert">{error}</span>}
            </div>
        );
    }

    if (variant === "circle") {
        return (
            <div className={cn(styles.favoriteButtonRoot, className)}>
                <button
                    type="button"
                    className={cn(styles.favoriteCircleButton, {
                        [styles.favoriteCircleButton_active]: favorite,
                    })}
                    aria-label={favorite ? "Удалить из избранного" : "Добавить в избранное"}
                    aria-pressed={favorite}
                    aria-busy={isPending}
                    disabled={isPending}
                    onClick={handleClick}
                >
                    <FavoritesIcon className={styles.favoriteCircleIcon} />
                </button>
                {error && (
                    <span
                        className={cn(styles.favoriteError, styles.favoriteError_right)}
                        role="alert"
                    >
                        {error}
                    </span>
                )}
            </div>
        );
    }

    return (
        <div className={cn(styles.favoriteButtonRoot, className)}>
            <button
                type="button"
                className={cn(styles.favoriteButton, { [styles.favoriteButton_active]: favorite })}
                aria-label={favorite ? "Удалить из избранного" : "Добавить в избранное"}
                aria-pressed={favorite}
                aria-busy={isPending}
                disabled={isPending}
                onClick={handleClick}
            >
                <FavoritesIcon className={styles.favoriteIcon} />
            </button>
            {error && <span className={styles.favoriteError} role="alert">{error}</span>}
        </div>
    );
};

export default ProductFavoriteButton