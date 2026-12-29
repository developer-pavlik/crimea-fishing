"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import cn from "clsx";
import styles from "./Header.module.scss";

const PRODUCT_DETAIL_PATH_RE = /^\/product\/[^/]+\/?$/;

interface HeaderShellProps {
    children: ReactNode;
}

export default function HeaderShell({ children }: HeaderShellProps) {
    const pathname = usePathname();
    const isProductDetailPage = PRODUCT_DETAIL_PATH_RE.test(pathname);

    return (
        <header
            className={cn(styles.header, {
                [styles.header_hiddenMobile]: isProductDetailPage,
            })}
        >
            {children}
        </header>
    );
}
