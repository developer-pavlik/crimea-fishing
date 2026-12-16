"use client";

import {
    ComboboxCancel,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
    ComboboxPopover,
    ComboboxProvider,
    ComboboxSelect as AriaComboboxSelect,
    ComboboxSelectArrow,
    ComboboxSeparator,
    useComboboxContext,
} from "@ariakit/react";
import cn from "clsx";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import SearchIcon from "../../../../public/icons/search.svg";
import FieldError from "../FieldError/FieldError";
import styles from "./ComboboxSelect.module.scss";

const ALL_OPTION_VALUE = "__combobox_select_all__";

export interface ComboboxSelectClassNames {
    field?: string;
    label?: string;
    triggerWrapper?: string;
    select?: string;
    selectSelected?: string;
    selectError?: string;
    value?: string;
    placeholder?: string;
    clearButton?: string;
    arrow?: string;
    popover?: string;
    searchWrapper?: string;
    searchInput?: string;
    list?: string;
    allItem?: string;
    item?: string;
}

export interface ComboboxSelectProps<TItem> {
    items: TItem[];
    getItemValue: (item: TItem) => string;
    isItemDisabled?: (item: TItem) => boolean;
    value: string | null;
    onChange: (value: string | null, item: TItem | null) => void;
    selectedItem?: TItem | null;
    searchValue?: string;
    onSearchChange?: (value: string) => void;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    resetValueOnHide?: boolean;
    label?: React.ReactNode;
    placeholder?: string;
    searchPlaceholder?: string;
    allOptionLabel?: React.ReactNode;
    allOptionIcon?: React.ReactNode;
    showAllOption?: boolean;
    clearable?: boolean;
    clearAriaLabel?: string;
    clearSearchAriaLabel?: string;
    renderTriggerValue?: (
        selectedItem: TItem | null,
        value: string | null,
    ) => React.ReactNode;
    renderItem: (
        item: TItem,
        state: { selected: boolean },
    ) => React.ReactNode;
    isLoading?: boolean;
    isLoadingMore?: boolean;
    hasMore?: boolean;
    onLoadMore?: () => void;
    loadingSkeletonCount?: number;
    renderLoading?: () => React.ReactNode;
    emptyTitle?: string;
    emptyDescription?: string;
    renderEmpty?: (searchValue: string) => React.ReactNode;
    error?: string | null;
    onRetry?: () => void;
    retryLabel?: string;
    disabled?: boolean;
    errorText?: string;
    id?: string;
    name?: string;
    className?: string;
    classNames?: ComboboxSelectClassNames;
    "aria-label"?: string;
}

function ComboboxSelect<TItem>({
    items,
    getItemValue,
    isItemDisabled,
    value,
    onChange,
    selectedItem: selectedItemProp,
    searchValue: controlledSearch,
    onSearchChange,
    open: controlledOpen,
    onOpenChange,
    resetValueOnHide = true,
    label,
    placeholder = "Выберите...",
    searchPlaceholder = "Поиск...",
    allOptionLabel = "Все",
    allOptionIcon,
    showAllOption = true,
    clearable = true,
    clearAriaLabel = "Очистить выбор",
    clearSearchAriaLabel = "Очистить поиск",
    renderTriggerValue,
    renderItem,
    isLoading = false,
    isLoadingMore = false,
    hasMore = false,
    onLoadMore,
    loadingSkeletonCount = 3,
    renderLoading,
    emptyTitle = "Ничего не найдено",
    emptyDescription = "Попробуйте изменить запрос",
    renderEmpty,
    error = null,
    onRetry,
    retryLabel = "Повторить",
    disabled = false,
    errorText,
    id,
    name,
    className,
    classNames,
    "aria-label": ariaLabel,
}: ComboboxSelectProps<TItem>) {
    const autoId = useId();
    const controlId = id ?? autoId;
    const isError = Boolean(errorText);

    const [internalSearch, setInternalSearch] = useState("");
    const [internalOpen, setInternalOpen] = useState(false);

    const searchValue =
        controlledSearch !== undefined ? controlledSearch : internalSearch;
    const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;

    const [listElement, setListElement] = useState<HTMLDivElement | null>(null);
    const [sentinelElement, setSentinelElement] =
        useState<HTMLDivElement | null>(null);

    const resolvedSelectedItem = useMemo(() => {
        if (value === null) {
            return null;
        }
        if (
            selectedItemProp &&
            getItemValue(selectedItemProp) === value
        ) {
            return selectedItemProp;
        }
        return items.find((item) => getItemValue(item) === value) ?? null;
    }, [getItemValue, items, selectedItemProp, value]);

    const handleSearchChange = useCallback(
        (nextSearch: string) => {
            if (controlledSearch === undefined) {
                setInternalSearch(nextSearch);
            }
            onSearchChange?.(nextSearch);
        },
        [controlledSearch, onSearchChange],
    );

    const handleOpenChange = useCallback(
        (nextOpen: boolean) => {
            if (controlledOpen === undefined) {
                setInternalOpen(nextOpen);
            }
            onOpenChange?.(nextOpen);
        },
        [controlledOpen, onOpenChange],
    );

    const handleSelectedValueChange = useCallback(
        (nextSelected: string) => {
            if (!nextSelected || nextSelected === ALL_OPTION_VALUE) {
                onChange(null, null);
                return;
            }
            const matched =
                items.find((item) => getItemValue(item) === nextSelected) ??
                (selectedItemProp &&
                getItemValue(selectedItemProp) === nextSelected
                    ? selectedItemProp
                    : null);
            onChange(nextSelected, matched);
        },
        [getItemValue, items, onChange, selectedItemProp],
    );

    const handleClearSelection = useCallback(
        (event: React.MouseEvent<HTMLButtonElement>) => {
            event.preventDefault();
            event.stopPropagation();
            onChange(null, null);
        },
        [onChange],
    );

    useEffect(() => {
        if (
            !isOpen ||
            !hasMore ||
            isLoading ||
            isLoadingMore ||
            Boolean(error) ||
            !listElement ||
            !sentinelElement
        ) {
            return;
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry?.isIntersecting) {
                    onLoadMore?.();
                }
            },
            {
                root: listElement,
                rootMargin: "80px 0px",
            },
        );

        observer.observe(sentinelElement);
        return () => observer.disconnect();
    }, [
        error,
        hasMore,
        isLoading,
        isLoadingMore,
        isOpen,
        items.length,
        listElement,
        onLoadMore,
        sentinelElement,
    ]);

    const hasSelection = value !== null;
    const showClearButton = clearable && hasSelection && !disabled;
    const ariakitSelectedValue =
        value !== null ? value : showAllOption ? ALL_OPTION_VALUE : "";

    return (
        <div className={cn(styles.field, className, classNames?.field)}>
            <ComboboxProvider
                selectedValue={ariakitSelectedValue}
                setSelectedValue={handleSelectedValueChange}
                inputValue={searchValue}
                setInputValue={handleSearchChange}
                open={isOpen}
                setOpen={handleOpenChange}
                placement="bottom-start"
                resetValueOnHide={resetValueOnHide}
            >
                {label && (
                    <label
                        htmlFor={controlId}
                        className={cn(styles.label, classNames?.label)}
                    >
                        {label}
                    </label>
                )}

                <div
                    className={cn(
                        styles.triggerWrapper,
                        classNames?.triggerWrapper,
                    )}
                >
                    <AriaComboboxSelect
                        id={controlId}
                        name={name}
                        disabled={disabled}
                        aria-label={ariaLabel}
                        aria-invalid={isError || undefined}
                        className={cn(
                            styles.select,
                            classNames?.select,
                            hasSelection && [
                                styles.select_selected,
                                classNames?.selectSelected,
                            ],
                            showClearButton && styles.select_clearable,
                            isError && [
                                styles.select_error,
                                classNames?.selectError,
                            ],
                        )}
                        render={<button type="button" />}
                    >
                        <span
                            className={cn(
                                styles.value,
                                classNames?.value,
                                !hasSelection && [
                                    styles.placeholder,
                                    classNames?.placeholder,
                                ],
                            )}
                        >
                            {renderTriggerValue ? (
                                renderTriggerValue(resolvedSelectedItem, value)
                            ) : hasSelection ? (
                                value
                            ) : (
                                <>
                                    {allOptionIcon && (
                                        <span
                                            className={styles.triggerIcon}
                                            aria-hidden="true"
                                        >
                                            {allOptionIcon}
                                        </span>
                                    )}
                                    <span className={styles.valueText}>
                                        {placeholder}
                                    </span>
                                </>
                            )}
                        </span>
                        <ComboboxSelectArrow
                            className={cn(styles.arrow, classNames?.arrow)}
                        />
                    </AriaComboboxSelect>

                    {showClearButton && (
                        <button
                            type="button"
                            className={cn(
                                styles.clearButton,
                                classNames?.clearButton,
                            )}
                            onClick={handleClearSelection}
                            aria-label={clearAriaLabel}
                        >
                            <svg
                                viewBox="0 0 12 12"
                                fill="none"
                                aria-hidden="true"
                                className={styles.clearIcon}
                            >
                                <path
                                    d="M9 3L3 9M3 3L9 9"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        </button>
                    )}
                </div>

                <ComboboxPopover
                    gutter={6}
                    portal
                    unmountOnHide
                    className={cn(styles.popover, classNames?.popover)}
                >
                    <div
                        className={cn(
                            styles.searchWrapper,
                            classNames?.searchWrapper,
                        )}
                    >
                        <SearchIcon
                            className={styles.searchIcon}
                            aria-hidden="true"
                        />
                        <ComboboxInput
                            autoSelect={false}
                            placeholder={searchPlaceholder}
                            aria-label={searchPlaceholder}
                            className={cn(
                                styles.searchInput,
                                classNames?.searchInput,
                            )}
                        />
                        <ComboboxSearchClear
                            className={styles.searchClear}
                            ariaLabel={clearSearchAriaLabel}
                        />
                    </div>

                    <ComboboxList
                        ref={setListElement}
                        className={cn(styles.list, classNames?.list)}
                    >
                        {showAllOption && (
                            <>
                                <ComboboxItem
                                    value={ALL_OPTION_VALUE}
                                    setValueOnClick={false}
                                    className={cn(
                                        styles.item,
                                        styles.allItem,
                                        classNames?.item,
                                        classNames?.allItem,
                                    )}
                                >
                                    {allOptionIcon && (
                                        <span
                                            className={styles.allItemIcon}
                                            aria-hidden="true"
                                        >
                                            {allOptionIcon}
                                        </span>
                                    )}
                                    <span className={styles.allItemLabel}>
                                        {allOptionLabel}
                                    </span>
                                </ComboboxItem>
                                <ComboboxSeparator
                                    className={styles.separator}
                                />
                            </>
                        )}

                        {isLoading ? (
                            renderLoading ? (
                                renderLoading()
                            ) : (
                                <div
                                    className={styles.skeletonList}
                                    role="status"
                                    aria-label="Загрузка списка"
                                >
                                    {Array.from(
                                        { length: loadingSkeletonCount },
                                        (_, idx) => (
                                            <div
                                                key={idx}
                                                className={styles.skeletonRow}
                                            >
                                                <span
                                                    className={
                                                        styles.skeletonAvatar
                                                    }
                                                />
                                                <span
                                                    className={
                                                        styles.skeletonLines
                                                    }
                                                >
                                                    <span
                                                        className={
                                                            styles.skeletonTitle
                                                        }
                                                    />
                                                    <span
                                                        className={
                                                            styles.skeletonSubtitle
                                                        }
                                                    />
                                                </span>
                                                <span
                                                    className={
                                                        styles.skeletonBadge
                                                    }
                                                />
                                            </div>
                                        ),
                                    )}
                                </div>
                            )
                        ) : error && items.length === 0 ? (
                            <div className={styles.stateBox} role="alert">
                                <p className={styles.errorMessage}>{error}</p>
                                {onRetry && (
                                    <button
                                        type="button"
                                        className={styles.retryButton}
                                        onClick={onRetry}
                                    >
                                        {retryLabel}
                                    </button>
                                )}
                            </div>
                        ) : items.length === 0 ? (
                            renderEmpty ? (
                                renderEmpty(searchValue)
                            ) : (
                                <div className={styles.stateBox}>
                                    <span
                                        className={styles.emptyIconCircle}
                                        aria-hidden="true"
                                    >
                                        <SearchIcon
                                            className={styles.emptyIcon}
                                        />
                                    </span>
                                    <p className={styles.emptyTitle}>
                                        {emptyTitle}
                                    </p>
                                    {emptyDescription && (
                                        <p className={styles.emptyDescription}>
                                            {emptyDescription}
                                        </p>
                                    )}
                                </div>
                            )
                        ) : (
                            <>
                                {items.map((item) => {
                                    const itemValue = getItemValue(item);
                                    const selected = value === itemValue;
                                    return (
                                        <ComboboxItem
                                            key={itemValue}
                                            value={itemValue}
                                            disabled={isItemDisabled?.(item)}
                                            setValueOnClick={false}
                                            className={cn(
                                                styles.item,
                                                classNames?.item,
                                            )}
                                        >
                                            {renderItem(item, { selected })}
                                        </ComboboxItem>
                                    );
                                })}

                                {isLoadingMore && (
                                    <div
                                        className={styles.loadMoreSkeleton}
                                        role="status"
                                        aria-label="Загрузка дополнительных элементов"
                                    >
                                        <span
                                            className={styles.skeletonAvatar}
                                        />
                                        <span className={styles.skeletonLines}>
                                            <span
                                                className={styles.skeletonTitle}
                                            />
                                            <span
                                                className={
                                                    styles.skeletonSubtitle
                                                }
                                            />
                                        </span>
                                        <span
                                            className={styles.skeletonBadge}
                                        />
                                    </div>
                                )}

                                {error && items.length > 0 && (
                                    <div
                                        className={styles.loadMoreError}
                                        role="alert"
                                    >
                                        <span
                                            className={styles.loadMoreErrorText}
                                        >
                                            {error}
                                        </span>
                                        {onRetry && (
                                            <button
                                                type="button"
                                                className={styles.retryButton}
                                                onClick={onRetry}
                                            >
                                                {retryLabel}
                                            </button>
                                        )}
                                    </div>
                                )}

                                {hasMore &&
                                    !isLoadingMore &&
                                    !error && (
                                        <div
                                            ref={setSentinelElement}
                                            className={styles.sentinel}
                                            aria-hidden="true"
                                        />
                                    )}
                            </>
                        )}
                    </ComboboxList>
                </ComboboxPopover>
            </ComboboxProvider>

            {errorText && <FieldError text={errorText} />}
        </div>
    );
}

function ComboboxSearchClear({
    className,
    ariaLabel,
}: {
    className?: string;
    ariaLabel: string;
}) {
    const store = useComboboxContext();

    return (
        <ComboboxCancel
            store={store}
            hideWhenEmpty
            className={className}
            aria-label={ariaLabel}
        >
            <svg
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden="true"
                className={styles.clearIcon}
            >
                <path
                    d="M9 3L3 9M3 3L9 9"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </svg>
        </ComboboxCancel>
    );
}

export default ComboboxSelect;
