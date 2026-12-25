"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import cn from "clsx";
import HomeIcon from "../../../public/icons/home.svg";
import CategoryIcon from "../../../public/icons/category.svg";
import BoxPlusIcon from "../../../public/icons/box-plus.svg";
import HeartIcon from "../../../public/icons/heart.svg";
import UserIcon from "../../../public/icons/user-outline.svg";
import GearIcon from "../../../public/icons/gear.svg";
import { useProductCategoriesMenu } from "@/components/ProductCategoriesMenu/ProductCategoriesMenuContext";
import styles from "./MobileMenu.module.scss";

type Props = {
    isAuthenticated: boolean;
    isAdmin: boolean;
    avatarUrl?: string;
};

const MobileMenuClient = ({ isAuthenticated, isAdmin, avatarUrl }: Props) => {
    const pathname = usePathname();
    const categoriesMenu = useProductCategoriesMenu();

    const isCatalogOpen = categoriesMenu?.isOpen ?? false;
    const handleCatalogClick = () => {
        categoriesMenu?.toggle();
    };
    const handleLinkClick = () => {
        if (isCatalogOpen) {
            categoriesMenu?.close();
        }
    };

    const isHomeActive = !isCatalogOpen && pathname === "/";
    const isCatalogActive = isCatalogOpen || pathname.startsWith("/catalog/");
    const isAddActive = !isCatalogOpen && pathname === "/products/add";
    const isFavoritesActive =
        !isCatalogOpen &&
        (pathname === "/profile/favorites" || pathname.startsWith("/profile/favorites/"));
    const isProfileActive =
        !isCatalogOpen &&
        (pathname === "/profile" ||
            (pathname.startsWith("/profile/") && !pathname.startsWith("/profile/favorites")));
    const isAdminActive = !isCatalogOpen && pathname.startsWith("/adminka");

    const profileLink = (
        <Link
            href="/profile"
            className={cn(styles.item, { [styles.item_active]: isProfileActive })}
            aria-current={isProfileActive ? "page" : undefined}
            onClick={handleLinkClick}
        >
            {avatarUrl ? (
                <Image
                    src={avatarUrl}
                    alt="Аватар пользователя"
                    width={24}
                    height={24}
                    unoptimized
                    className={cn(styles.avatar, { [styles.avatar_active]: isProfileActive })}
                />
            ) : (
                <UserIcon className={styles.icon} aria-hidden="true" />
            )}
            <span className={styles.label}>Профиль</span>
        </Link>
    );

    return (
        <nav className={styles.nav} aria-label="Мобильное меню">
            <div className={styles.list}>
                <Link
                    href="/"
                    className={cn(styles.item, { [styles.item_active]: isHomeActive })}
                    aria-current={isHomeActive ? "page" : undefined}
                    onClick={handleLinkClick}
                >
                    <HomeIcon className={styles.icon} aria-hidden="true" />
                    <span className={styles.label}>Главная</span>
                </Link>

                <button
                    type="button"
                    className={cn(styles.item, { [styles.item_active]: isCatalogActive })}
                    aria-expanded={isCatalogOpen}
                    aria-controls={categoriesMenu?.menuId}
                    aria-haspopup="true"
                    onClick={handleCatalogClick}
                >
                    <CategoryIcon className={styles.icon} aria-hidden="true" />
                    <span className={styles.label}>Каталог</span>
                </button>

                {isAuthenticated && (
                    <>
                        <Link
                            href="/products/add"
                            className={cn(styles.item, styles.addItem, {
                                [styles.addItem_active]: isAddActive,
                            })}
                            aria-current={isAddActive ? "page" : undefined}
                            onClick={handleLinkClick}
                        >
                            <span className={styles.addButton} aria-hidden="true">
                                <BoxPlusIcon className={styles.plusIcon} aria-hidden="true" />
                            </span>
                            <span className={cn(styles.label, styles.addLabel)}>Добавить</span>
                        </Link>

                        {isAdmin ? (
                            <>
                                {profileLink}
                                <Link
                                    href="/adminka"
                                    className={cn(styles.item, {
                                        [styles.item_active]: isAdminActive,
                                    })}
                                    aria-current={isAdminActive ? "page" : undefined}
                                    onClick={handleLinkClick}
                                >
                                    <GearIcon className={styles.icon} aria-hidden="true" />
                                    <span className={styles.label}>Админка</span>
                                </Link>
                            </>
                        ) : (
                            <>
                                <Link
                                    href="/profile/favorites"
                                    className={cn(styles.item, {
                                        [styles.item_active]: isFavoritesActive,
                                    })}
                                    aria-current={isFavoritesActive ? "page" : undefined}
                                    onClick={handleLinkClick}
                                >
                                    <HeartIcon className={styles.icon} aria-hidden="true" />
                                    <span className={styles.label}>Избранное</span>
                                </Link>
                                {profileLink}
                            </>
                        )}
                    </>
                )}
            </div>
        </nav>
    );
};

export default MobileMenuClient;
