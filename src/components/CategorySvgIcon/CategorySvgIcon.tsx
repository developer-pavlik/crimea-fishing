import cn from "clsx";
import { sanitizeCategorySvg } from "@/types/admin-categories";
import CategoryFallbackIcon from "../../../public/icons/category.svg";
import styles from "./CategorySvgIcon.module.scss";

interface CategorySvgIconProps {
    svg: string | null | undefined;
    className?: string;
}

export default function CategorySvgIcon({ svg, className }: CategorySvgIconProps) {
    const sanitized = svg ? sanitizeCategorySvg(svg) : null;

    if (sanitized && sanitized.ok && sanitized.value) {
        return (
            <span
                className={cn(styles.icon, className)}
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: sanitized.value }}
            />
        );
    }

    return (
        <span className={cn(styles.icon, styles.icon_fallback, className)} aria-hidden="true">
            <CategoryFallbackIcon />
        </span>
    );
}
