"use client";

import {
    Select as AriaSelect,
    SelectArrow,
    SelectItem,
    SelectPopover,
    SelectProvider,
    useSelectContext,
} from "@ariakit/react";
import cn from "clsx";
import { useId } from "react";
import CategorySvgIcon from "@/components/CategorySvgIcon/CategorySvgIcon";
import FieldError from "@/components/ui/FieldError/FieldError";
import CategoryFallbackIcon from "../../../public/icons/category.svg";
import CheckmarkIcon from "../../../public/icons/checkmark.svg";
import styles from "./CategorySelect.module.scss";

export interface CategorySelectOption {
    id: string;
    name: string;
    icon?: string | null;
    description?: string | null;
}

export interface CategorySelectProps {
    categories: CategorySelectOption[];
    value?: string;
    defaultValue?: string;
    onChange?: (categoryId: string) => void;
    onBlur?: () => void;
    label?: React.ReactNode;
    placeholder?: string;
    name?: string;
    id?: string;
    disabled?: boolean;
    errorText?: string;
    className?: string;
    "aria-label"?: string;
}

export default function CategorySelect({
    categories,
    value,
    defaultValue,
    onChange,
    onBlur,
    label,
    placeholder = "Выберите категорию",
    name,
    id,
    disabled,
    errorText,
    className,
    "aria-label": ariaLabel = "Категория товара",
}: CategorySelectProps) {
    const autoId = useId();
    const controlId = id ?? autoId;
    const isError = Boolean(errorText);

    return (
        <div className={cn(styles.field, className)}>
            <SelectProvider
                value={value}
                defaultValue={defaultValue}
                setValue={(nextValue) => {
                    if (typeof nextValue === "string") {
                        onChange?.(nextValue);
                    }
                }}
            >
                {label && (
                    <label htmlFor={controlId} className={styles.label}>
                        {label}
                    </label>
                )}
                <AriaSelect
                    id={controlId}
                    name={name}
                    disabled={disabled}
                    aria-label={label ? undefined : ariaLabel}
                    aria-invalid={isError || undefined}
                    onBlur={onBlur}
                    className={cn(styles.trigger, isError && styles.trigger_error)}
                    render={<button type="button" />}
                >
                    <CategorySelectValue
                        categories={categories}
                        placeholder={placeholder}
                    />
                    <SelectArrow className={styles.arrow} />
                </AriaSelect>
                <SelectPopover
                    gutter={4}
                    sameWidth
                    portal
                    className={styles.popover}
                >
                    {categories.length > 0 ? (
                        categories.map((category) => {
                            const description = category.description?.trim();

                            return (
                                <SelectItem
                                    key={category.id}
                                    value={category.id}
                                    className={styles.item}
                                >
                                    <span className={styles.itemLeft}>
                                        <span className={styles.itemBadge}>
                                            <CategorySvgIcon
                                                svg={category.icon}
                                                className={styles.itemIcon}
                                            />
                                        </span>
                                        <span className={styles.itemTexts}>
                                            <span className={styles.itemName}>
                                                {category.name}
                                            </span>
                                            {description && (
                                                <span className={styles.itemDescription}>
                                                    {description}
                                                </span>
                                            )}
                                        </span>
                                    </span>
                                    <CheckmarkIcon
                                        className={styles.check}
                                        aria-hidden="true"
                                    />
                                </SelectItem>
                            );
                        })
                    ) : (
                        <div className={styles.empty}>Категории недоступны</div>
                    )}
                </SelectPopover>
            </SelectProvider>
            {errorText && <FieldError text={errorText} />}
        </div>
    );
}

function CategorySelectValue({
    categories,
    placeholder,
}: {
    categories: CategorySelectOption[];
    placeholder: string;
}) {
    const store = useSelectContext();
    const current = store?.useState("value");
    const selected = categories.find((category) => category.id === current);

    if (!selected) {
        return (
            <span className={styles.value}>
                <span className={cn(styles.triggerBadge, styles.triggerBadge_empty)}>
                    <CategoryFallbackIcon className={styles.triggerIcon} aria-hidden="true" />
                </span>
                <span className={cn(styles.valueText, styles.placeholder)}>
                    {placeholder}
                </span>
            </span>
        );
    }

    return (
        <span className={styles.value}>
            <span className={styles.triggerBadge}>
                <CategorySvgIcon svg={selected.icon} className={styles.triggerIcon} />
            </span>
            <span className={styles.valueText}>{selected.name}</span>
        </span>
    );
}
