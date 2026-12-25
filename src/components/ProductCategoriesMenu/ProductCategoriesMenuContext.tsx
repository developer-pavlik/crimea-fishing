"use client";

import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useId,
    useMemo,
    useState,
} from "react";
import { usePathname } from "next/navigation";

type ProductCategoriesMenuContextValue = {
    isOpen: boolean;
    menuId: string;
    open: () => void;
    close: () => void;
    toggle: () => void;
};

const ProductCategoriesMenuContext = createContext<ProductCategoriesMenuContextValue | null>(null);

export const ProductCategoriesMenuProvider = ({ children }: { children: ReactNode }) => {
    const pathname = usePathname();
    const [openPathname, setOpenPathname] = useState<string | null>(null);
    const menuId = useId();

    const isOpen = openPathname === pathname;

    const open = useCallback(() => setOpenPathname(pathname), [pathname]);
    const close = useCallback(() => setOpenPathname(null), []);
    const toggle = useCallback(
        () => setOpenPathname((current) => (current === pathname ? null : pathname)),
        [pathname],
    );

    const value = useMemo(
        () => ({ isOpen, menuId, open, close, toggle }),
        [isOpen, menuId, open, close, toggle],
    );

    return (
        <ProductCategoriesMenuContext.Provider value={value}>
            {children}
        </ProductCategoriesMenuContext.Provider>
    );
};

export const useProductCategoriesMenu = () => useContext(ProductCategoriesMenuContext);
