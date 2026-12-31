'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import cn from 'clsx';
import Logo from '@/components/Logo/Logo';
import type { AdminUserRole } from '@/types/admin-users';
import styles from './AdminSidebar.module.scss';
import ExitIcon from '../../../public/icons/exit.svg';
import CategoryIcon from '../../../public/icons/category.svg';
import BoxIcon from '../../../public/icons/box.svg';
import ImgIcon from '../../../public/icons/img.svg';
import MainIcon from '../../../public/icons/main.svg';
import UsersIcon from '../../../public/icons/users.svg';
import CloseIcon from '../../../public/icons/close.svg';

const navItems: Array<{
    label: string;
    href: string;
    icon: React.ReactNode;
    allowedRoles?: AdminUserRole[];
    hasModerationBadge?: boolean;
}> = [
    {
        label: 'Главная',
        href: '/adminka',
        icon: <MainIcon />,
    },
    {
        label: 'Пользователи',
        href: '/adminka/users',
        icon: <UsersIcon />,
    },
    {
        label: 'Продукты',
        href: '/adminka/products',
        icon: <BoxIcon />,
        hasModerationBadge: true,
    },
    {
        label: 'Категории',
        href: '/adminka/categories',
        icon: <CategoryIcon />,
        allowedRoles: ['admin', 'superadmin'],
    },
    {
        label: 'Баннеры',
        href: '/adminka/banners',
        icon: <ImgIcon />,
        allowedRoles: ['admin', 'superadmin'],
    },
];

interface AdminSidebarProps {
    userRole: AdminUserRole;
    pendingModerationCount?: number;
}

const AdminSidebar = ({
    userRole,
    pendingModerationCount = 0,
}: AdminSidebarProps) => {
    const pathname = usePathname();
    const [railExpanded, setRailExpanded] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);

    const visibleItems = navItems.filter(
        (item) => !item.allowedRoles || item.allowedRoles.includes(userRole),
    );

    useEffect(() => {
        if (!drawerOpen) return;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setDrawerOpen(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [drawerOpen]);

    const isItemActive = (href: string) =>
        href === '/adminka' ? pathname === '/adminka' : pathname.startsWith(href);

    return (
        <>
            {/* Desktop full sidebar & Tablet collapsible mini-rail */}
            <aside
                className={cn(
                    styles.sidebar,
                    railExpanded && styles.sidebarExpanded,
                )}
                aria-label="Навигация админ-панели"
            >
                <div className={styles.brand}>
                    <div className={styles.brandFull}>
                        <Logo isAdmin />
                    </div>
                    <div className={styles.brandCompact}>
                        <Logo isAdmin compact />
                    </div>
                    <Link
                        className={cn(styles.backLink, styles.desktopBackLink)}
                        href="/"
                        aria-label="Вернуться на сайт"
                        title="Вернуться на сайт"
                    >
                        <ExitIcon className={styles.backLinkIcon} />
                    </Link>
                </div>

                <nav className={styles.nav}>
                    <ul className={styles.list}>
                        {visibleItems.map((item) => {
                            const active = isItemActive(item.href);
                            const showBadge =
                                Boolean(item.hasModerationBadge) &&
                                pendingModerationCount > 0;

                            return (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        className={cn(
                                            styles.link,
                                            active && styles.active,
                                        )}
                                        title={item.label}
                                        aria-label={item.label}
                                    >
                                        <span className={styles.icon}>
                                            {item.icon}
                                        </span>
                                        <span className={styles.label}>
                                            {item.label}
                                        </span>
                                        {showBadge ? (
                                            <>
                                                <span
                                                    className={styles.railDot}
                                                    aria-hidden="true"
                                                />
                                                <span className={styles.badgeCount}>
                                                    {pendingModerationCount}
                                                </span>
                                            </>
                                        ) : null}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                {/* Tablet mini-rail footer controls */}
                <div className={styles.railFooter}>
                    <button
                        type="button"
                        className={styles.railToggleBtn}
                        onClick={() => setRailExpanded((prev) => !prev)}
                        aria-expanded={railExpanded}
                        aria-label={
                            railExpanded ? 'Свернуть меню' : 'Развернуть меню'
                        }
                        title={
                            railExpanded ? 'Свернуть меню' : 'Развернуть меню'
                        }
                    >
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                            className={styles.railToggleIcon}
                        >
                            <rect
                                x="3"
                                y="4"
                                width="18"
                                height="16"
                                rx="3"
                                stroke="currentColor"
                                strokeWidth="1.8"
                            />
                            <path
                                d="M9 4V20"
                                stroke="currentColor"
                                strokeWidth="1.8"
                            />
                        </svg>
                        <span className={styles.railFooterLabel}>Свернуть</span>
                    </button>

                    <Link
                        className={styles.railExitLink}
                        href="/"
                        aria-label="Вернуться на сайт"
                        title="Вернуться на сайт"
                    >
                        <ExitIcon className={styles.railExitIcon} />
                        <span className={styles.railFooterLabel}>На сайт</span>
                    </Link>
                </div>
            </aside>

            {/* Mobile sticky topbar (Variant 2 approach) */}
            <header className={styles.mobileTopbar}>
                <div className={styles.mobileTopbarLeft}>
                    <button
                        type="button"
                        className={styles.mobileMenuBtn}
                        onClick={() => setDrawerOpen(true)}
                        aria-label="Открыть меню"
                        aria-expanded={drawerOpen}
                    >
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                            className={styles.mobileMenuIcon}
                        >
                            <path
                                d="M4 7H20M4 12H20M4 17H20"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                            />
                        </svg>
                    </button>
                    <Logo isAdmin className={styles.mobileLogo} />
                </div>

                <Link
                    className={styles.mobileExitLink}
                    href="/"
                    aria-label="Вернуться на сайт"
                    title="Вернуться на сайт"
                >
                    <ExitIcon className={styles.mobileExitIcon} />
                </Link>
            </header>

            {/* Mobile slide-out drawer */}
            <div
                className={cn(
                    styles.drawerBackdrop,
                    drawerOpen && styles.drawerBackdropOpen,
                )}
                onClick={() => setDrawerOpen(false)}
                aria-hidden="true"
            />
            <aside
                className={cn(
                    styles.drawerPanel,
                    drawerOpen && styles.drawerPanelOpen,
                )}
                aria-label="Меню админ-панели"
                aria-hidden={!drawerOpen}
            >
                <div className={styles.drawerHead}>
                    <Logo isAdmin className={styles.mobileLogo} />
                    <button
                        type="button"
                        className={styles.drawerCloseBtn}
                        onClick={() => setDrawerOpen(false)}
                        aria-label="Закрыть меню"
                    >
                        <CloseIcon className={styles.drawerCloseIcon} />
                    </button>
                </div>

                <nav className={styles.drawerNav}>
                    <ul className={styles.drawerList}>
                        {visibleItems.map((item) => {
                            const active = isItemActive(item.href);
                            const showBadge =
                                Boolean(item.hasModerationBadge) &&
                                pendingModerationCount > 0;

                            return (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        className={cn(
                                            styles.drawerLink,
                                            active && styles.drawerLinkActive,
                                        )}
                                        onClick={() => setDrawerOpen(false)}
                                    >
                                        <span className={styles.icon}>
                                            {item.icon}
                                        </span>
                                        <span>{item.label}</span>
                                        {showBadge ? (
                                            <span
                                                className={styles.drawerBadge}
                                            >
                                                {pendingModerationCount}
                                            </span>
                                        ) : null}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                <div className={styles.drawerFooter}>
                    <Link
                        className={styles.drawerExitLink}
                        href="/"
                        onClick={() => setDrawerOpen(false)}
                    >
                        <ExitIcon className={styles.drawerExitIcon} />
                        <span>Вернуться на сайт</span>
                    </Link>
                </div>
            </aside>
        </>
    );
};

export default AdminSidebar;
