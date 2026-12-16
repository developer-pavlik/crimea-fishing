'use client';

import type { MouseEvent } from 'react';
import cn from 'clsx';
import { MenuProvider, MenuButton, Menu, MenuItem } from '@ariakit/react';
import MenuIcon from '../../../public/icons/ellipsis.svg';
import styles from './ProductTileMenu.module.scss';

export interface ProductTileMenuItem {
    id: string;
    label: string;
    onClick: () => void;
    variant?: 'default' | 'positive' | 'danger';
    disabled?: boolean;
}

export interface ProductTileMenuProps {
    items?: ProductTileMenuItem[];
    ariaLabel?: string;
}

const ProductTileMenu = ({
    items,
    ariaLabel = 'Действия с товаром',
}: ProductTileMenuProps) => {
    if (items !== undefined && items.length === 0) {
        return null;
    }

    return (
        <MenuProvider placement="bottom-end">
            <MenuButton
                className={styles.menuButton}
                aria-label={ariaLabel}
                onClick={(event: MouseEvent<HTMLButtonElement>) => {
                    event.stopPropagation();
                }}
            >
                <MenuIcon className={styles.menuIcon} />
            </MenuButton>
            <Menu
                gutter={8}
                portal
                className={styles.menu}
                onClick={(event: MouseEvent<HTMLDivElement>) => {
                    event.stopPropagation();
                }}
            >
                {items ? (
                    items.map((item) => (
                        <MenuItem
                            key={item.id}
                            disabled={item.disabled}
                            className={cn(
                                styles.menuItem,
                                item.variant === 'positive' && styles.menuItem_positive,
                                item.variant === 'danger' && styles.menuItem_danger,
                            )}
                            onClick={(event: MouseEvent<HTMLDivElement>) => {
                                event.stopPropagation();
                                item.onClick();
                            }}
                        >
                            {item.label}
                        </MenuItem>
                    ))
                ) : (
                    <>
                        <MenuItem className={styles.menuItem}>Option 1</MenuItem>
                        <MenuItem className={styles.menuItem}>Option 2</MenuItem>
                        <MenuItem className={styles.menuItem}>Option 3</MenuItem>
                    </>
                )}
            </Menu>
        </MenuProvider>
    );
};

export default ProductTileMenu;
