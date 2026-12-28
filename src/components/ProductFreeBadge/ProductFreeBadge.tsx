import cn from "clsx";
import styles from "./ProductFreeBadge.module.scss";

export type ProductFreeBadgeSize = "sm" | "md" | "lg";

interface ProductFreeBadgeProps {
    size?: ProductFreeBadgeSize;
    className?: string;
}

const ProductFreeBadge = ({
    size = "sm",
    className,
}: ProductFreeBadgeProps) => {
    return (
        <span className={cn(styles.freeBadge, styles[size], className)}>
            Халява
        </span>
    );
};

export default ProductFreeBadge;
