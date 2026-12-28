"use client";

import { useRouter } from "next/navigation";
import cn from "clsx";
import { Button } from "@/components/ui/Button/Button";
import PrevIcon from "../../../public/icons/prev.svg";
import LeftArrowIcon from "../../../public/icons/left-arrow.svg";
import styles from "./Backlink.module.scss";

interface BacklinkProps {
    variant?: "default" | "ghost";
    className?: string;
}

export default function Backlink({ variant = "default", className }: BacklinkProps) {
    const router = useRouter();

    if (variant === "ghost") {
        return (
            <button
                type="button"
                className={cn(styles.ghost, className)}
                onClick={() => router.back()}
            >
                <LeftArrowIcon className={styles.ghostIcon} aria-hidden="true" />
                <span className={styles.text}>Назад</span>
            </button>
        );
    }

    return (
        <Button
            view="secondary"
            className={cn(styles.backlink, className)}
            onClick={() => router.back()}
        >
            <PrevIcon className={styles.icon} aria-hidden="true" />
            <span className={styles.text}>Назад</span>
        </Button>
    );
}
