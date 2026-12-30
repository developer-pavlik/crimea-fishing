"use client";

import cn from "clsx";
import { Button } from "@/components/ui/Button/Button";
import { useProductCategoriesMenu } from "@/components/ProductCategoriesMenu/ProductCategoriesMenuContext";
import ChatIcon from "../../../public/icons/chat.svg";
import EditIcon from "../../../public/icons/edit.svg";
import DeleteIcon from "../../../public/icons/delete.svg";
import EyeIcon from "../../../public/icons/eye.svg";
import EyeOffIcon from "../../../public/icons/eye-off.svg";
import styles from "./MobileProductActions.module.scss";

interface MobileProductActionsProps {
    productId: string;
    isAuthenticated: boolean;
    isOwner: boolean;
    canManage: boolean;
    isHidden: boolean;
    isTogglingHidden?: boolean;
    onToggleHidden: () => void;
    onDeleteClick: () => void;
}

export default function MobileProductActions({
    productId,
    isAuthenticated,
    isOwner,
    canManage,
    isHidden,
    isTogglingHidden = false,
    onToggleHidden,
    onDeleteClick,
}: MobileProductActionsProps) {
    const categoriesMenu = useProductCategoriesMenu();
    const isCatalogOpen = categoriesMenu?.isOpen ?? false;

    const showChat = !isOwner;
    const showManage = isAuthenticated && canManage;

    if (!showChat && !showManage) {
        return null;
    }

    const isOwnerOnly = !showChat && showManage;
    const isAdminWithChat = showChat && showManage;

    return (
        <div
            className={cn(styles.wrapper, {
                [styles.wrapper_guest]: !isAuthenticated,
                [styles.wrapper_hidden]: isCatalogOpen,
            })}
        >
            <div
                className={cn(styles.panel, {
                    [styles.panel_compact]: isAdminWithChat,
                })}
                role="region"
                aria-label="Действия с объявлением"
            >
                {showChat && (
                    <Button
                        view="primary"
                        className={cn(styles.chatButton, {
                            [styles.chatButton_compact]: isAdminWithChat,
                        })}
                    >
                        <ChatIcon className={styles.icon} aria-hidden="true" />
                        <span className={styles.buttonText}>Написать продавцу</span>
                    </Button>
                )}

                {showManage && (
                    <>
                        <Button
                            type="button"
                            view="muted"
                            className={cn(styles.manageButton, {
                                [styles.manageButton_labeled]: isOwnerOnly,
                                [styles.manageButton_compact]: isAdminWithChat,
                            })}
                            disabled={isTogglingHidden}
                            aria-label={isHidden ? "Показать" : "Скрыть"}
                            title={isHidden ? "Показать" : "Скрыть"}
                            onClick={onToggleHidden}
                        >
                            {isHidden ? (
                                <EyeIcon className={styles.icon} aria-hidden="true" />
                            ) : (
                                <EyeOffIcon className={styles.icon} aria-hidden="true" />
                            )}
                            {isOwnerOnly && (
                                <span className={styles.buttonText}>
                                    {isHidden ? "Показать" : "Скрыть"}
                                </span>
                            )}
                        </Button>

                        <Button
                            asLink
                            href={`/product/${productId}/edit`}
                            view="muted"
                            className={cn(styles.manageButton, {
                                [styles.manageButton_labeled]: isOwnerOnly,
                                [styles.manageButton_compact]: isAdminWithChat,
                            })}
                            aria-label="Редактировать"
                            title="Редактировать"
                        >
                            <EditIcon className={styles.icon} aria-hidden="true" />
                            {isOwnerOnly && (
                                <span className={styles.buttonText}>Редактировать</span>
                            )}
                        </Button>

                        <Button
                            type="button"
                            view="negative-outline"
                            className={cn(styles.manageButton, {
                                [styles.manageButton_compact]: isAdminWithChat,
                            })}
                            aria-label="Удалить"
                            title="Удалить"
                            onClick={onDeleteClick}
                        >
                            <DeleteIcon className={styles.icon} aria-hidden="true" />
                        </Button>
                    </>
                )}
            </div>
        </div>
    );
}
