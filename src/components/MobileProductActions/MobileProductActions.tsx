"use client";

import cn from "clsx";
import { Button } from "@/components/ui/Button/Button";
import { useProductCategoriesMenu } from "@/components/ProductCategoriesMenu/ProductCategoriesMenuContext";
import ChatIcon from "../../../public/icons/chat.svg";
import EditIcon from "../../../public/icons/edit.svg";
import DeleteIcon from "../../../public/icons/delete.svg";
import styles from "./MobileProductActions.module.scss";

interface MobileProductActionsProps {
    productId: string;
    isAuthenticated: boolean;
    isOwner: boolean;
    canManage: boolean;
    onDeleteClick: () => void;
}

export default function MobileProductActions({
    productId,
    isAuthenticated,
    isOwner,
    canManage,
    onDeleteClick,
}: MobileProductActionsProps) {
    const categoriesMenu = useProductCategoriesMenu();
    const isCatalogOpen = categoriesMenu?.isOpen ?? false;

    const showChat = !isOwner;
    const showManage = isAuthenticated && canManage;

    if ((!showChat && !showManage) || isCatalogOpen) {
        return null;
    }

    const isOwnerOnly = !showChat && showManage;

    return (
        <div
            className={cn(styles.wrapper, {
                [styles.wrapper_guest]: !isAuthenticated,
            })}
            data-mobile-product-actions={isAuthenticated ? "auth" : "guest"}
        >
            <div
                className={styles.panel}
                role="region"
                aria-label="Действия с объявлением"
            >
                {showChat && (
                    <Button view="primary" className={styles.chatButton}>
                        <ChatIcon className={styles.icon} aria-hidden="true" />
                        <span>Написать продавцу</span>
                    </Button>
                )}

                {showManage && (
                    <>
                        <Button
                            asLink
                            href={`/product/${productId}/edit`}
                            view="muted"
                            className={cn(styles.manageButton, {
                                [styles.manageButton_labeled]: isOwnerOnly,
                            })}
                            aria-label="Редактировать"
                            title="Редактировать"
                        >
                            <EditIcon className={styles.icon} aria-hidden="true" />
                            {isOwnerOnly && <span>Редактировать</span>}
                        </Button>

                        <Button
                            type="button"
                            view="negative-outline"
                            className={cn(styles.manageButton, {
                                [styles.manageButton_labeled]: isOwnerOnly,
                            })}
                            aria-label="Удалить"
                            title="Удалить"
                            onClick={onDeleteClick}
                        >
                            <DeleteIcon className={styles.icon} aria-hidden="true" />
                            {isOwnerOnly && <span>Удалить</span>}
                        </Button>
                    </>
                )}
            </div>
        </div>
    );
}
