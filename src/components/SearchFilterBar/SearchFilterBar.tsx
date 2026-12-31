'use client';

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
    Dialog,
    DialogDismiss,
    DialogHeading,
    Popover,
    PopoverDisclosure,
    PopoverDismiss,
    PopoverProvider,
} from '@ariakit/react';
import cn from 'clsx';
import TextInput from '@/components/ui/TextInput/TextInput';
import FieldError from '@/components/ui/FieldError/FieldError';
import { formatPrice } from '@/lib/formatPrice';
import {
    EMPTY_SEARCH_FILTERS,
    hasActiveSearchFilters,
    setSearchFilterParams,
    type SearchConditionFilter,
    type SearchDeliveryFilter,
    type SearchFilters as SearchFiltersValue,
} from '@/lib/search-filters';
import styles from './SearchFilterBar.module.scss';

const PRICE_DEBOUNCE_MS = 500;
const SHEET_TRANSITION_MS = 240;
const SWIPE_CLOSE_MIN_PX = 100;
const SWIPE_FLICK_VELOCITY = 0.5;
const SWIPE_FLICK_MIN_PX = 24;

interface SearchFiltersForm {
    priceFrom: string;
    priceTo: string;
    onlyFree: boolean;
    condition: SearchConditionFilter;
    delivery: SearchDeliveryFilter;
    onlyWithPhoto: boolean;
}

const DELIVERY_OPTIONS: { value: SearchDeliveryFilter; label: string }[] = [
    { value: 'any', label: 'Любой' },
    { value: 'pickup', label: 'Самовывоз' },
    { value: 'carrier', label: 'Транспортной компанией' },
];

const CONDITION_OPTIONS: { value: SearchConditionFilter; label: string }[] = [
    { value: 'any', label: 'Любое' },
    { value: 'new', label: 'Новый' },
    { value: 'used', label: 'Б/У' },
];

const PRICE_PRESETS: { label: string; from: string; to: string }[] = [
    { label: 'До 5 000 ₽', from: '', to: '5000' },
    { label: '5 000 – 15 000 ₽', from: '5000', to: '15000' },
    { label: 'От 15 000 ₽', from: '15000', to: '' },
];

const validatePrice = (value: string) => {
    if (value === '') return true;
    const n = Number(value);
    if (!Number.isSafeInteger(n)) return 'Введите целое число';
    if (n < 0) return 'Цена не может быть отрицательной';
    return true;
};

const toFormValues = (filters: SearchFiltersValue): SearchFiltersForm => ({
    priceFrom: filters.priceFrom === null ? '' : String(filters.priceFrom),
    priceTo: filters.priceTo === null ? '' : String(filters.priceTo),
    onlyFree: filters.onlyFree,
    condition: filters.condition,
    delivery: filters.delivery,
    onlyWithPhoto: filters.onlyWithPhoto,
});

// Возвращает null, если цены в форме невалидны.
const toFilters = (values: SearchFiltersForm): SearchFiltersValue | null => {
    const parse = (value: string) => {
        if (value === '') return null;
        return validatePrice(value) === true ? Number(value) : NaN;
    };
    const priceFrom = values.onlyFree ? null : parse(values.priceFrom);
    const priceTo = values.onlyFree ? null : parse(values.priceTo);

    if (Number.isNaN(priceFrom) || Number.isNaN(priceTo)) return null;
    if (priceFrom !== null && priceTo !== null && priceFrom > priceTo) return null;

    return {
        priceFrom,
        priceTo,
        onlyFree: values.onlyFree,
        condition: values.condition,
        delivery: values.delivery,
        onlyWithPhoto: values.onlyWithPhoto,
    };
};

const serialize = (filters: SearchFiltersValue) => {
    const params = new URLSearchParams();
    setSearchFilterParams(params, filters);
    params.sort();
    return params.toString();
};

type ChipKey = 'price' | 'onlyFree' | 'condition' | 'delivery' | 'onlyWithPhoto';

interface ActiveChip {
    key: ChipKey;
    label: string;
    isFree?: boolean;
}

interface SearchFilterBarProps {
    filters: SearchFiltersValue;
    onChange: (filters: SearchFiltersValue) => void;
    mobileSort?: ReactNode;
    ariaLabel?: string;
}

const ChevronDownIcon = () => (
    <svg
        className={styles.chevronIcon}
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <polyline points="6 9 12 15 18 9" />
    </svg>
);

const SearchFilterBar = ({
    filters,
    onChange,
    mobileSort,
    ariaLabel = 'Фильтры',
}: SearchFilterBarProps) => {
    const {
        register,
        control,
        setValue,
        getValues,
        trigger,
        clearErrors,
        reset,
        formState: { errors },
    } = useForm<SearchFiltersForm>({
        mode: 'onChange',
        defaultValues: toFormValues(filters),
    });

    const [priceOpen, setPriceOpen] = useState(false);
    const [conditionOpen, setConditionOpen] = useState(false);
    const [deliveryOpen, setDeliveryOpen] = useState(false);
    const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

    const [dragOffsetY, setDragOffsetY] = useState(0);
    const [dragProgress, setDragProgress] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const [isDismissing, setIsDismissing] = useState(false);

    const sheetRef = useRef<HTMLDivElement | null>(null);
    const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const dragStateRef = useRef<{
        pointerId: number;
        startY: number;
        sheetHeight: number;
        currentY: number;
        sampleY: number;
        sampleTime: number;
        prevSampleY: number;
        prevSampleTime: number;
    } | null>(null);

    useEffect(() => {
        return () => {
            if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
        };
    }, []);

    const values = useWatch({ control });
    const onlyFree = values.onlyFree ?? false;
    const priceFrom = values.priceFrom ?? '';
    const priceTo = values.priceTo ?? '';
    const condition = values.condition ?? 'any';
    const delivery = values.delivery ?? 'any';
    const onlyWithPhoto = values.onlyWithPhoto ?? false;

    const priceError = errors.priceFrom?.message ?? errors.priceTo?.message;
    const propKey = serialize(filters);
    const lastSent = useRef(filters);
    const onChangeRef = useRef(onChange);
    const skipDebounceRef = useRef(false);

    useEffect(() => {
        onChangeRef.current = onChange;
    });

    // Синхронизация формы с URL при внешнем изменении (кнопки «Назад»/«Вперёд» или сброс из пустой выдачи).
    useEffect(() => {
        if (propKey === serialize(lastSent.current)) return;
        lastSent.current = filters;
        reset(toFormValues(filters));
        clearErrors();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [propKey, reset, clearErrors]);

    // Применение фильтров на десктопе: сразу для флагов/пресетов, с задержкой для ручного ввода цен.
    // Когда открыта мобильная шторка, изменения накапливаются в черновике до нажатия «Показать».
    useEffect(() => {
        if (mobileSheetOpen) return;

        const next = toFilters({
            priceFrom,
            priceTo,
            onlyFree,
            condition,
            delivery,
            onlyWithPhoto,
        });
        if (!next) return;

        const prev = lastSent.current;
        if (serialize(next) === serialize(prev)) return;

        const priceChanged =
            next.priceFrom !== prev.priceFrom || next.priceTo !== prev.priceTo;
        const delay = priceChanged && !skipDebounceRef.current ? PRICE_DEBOUNCE_MS : 0;
        skipDebounceRef.current = false;

        const timer = setTimeout(() => {
            lastSent.current = next;
            onChangeRef.current(next);
        }, delay);

        return () => clearTimeout(timer);
    }, [mobileSheetOpen, priceFrom, priceTo, onlyFree, condition, delivery, onlyWithPhoto]);

    const validateRange = () => {
        const current = getValues();
        if (
            current.priceFrom !== '' &&
            current.priceTo !== '' &&
            Number(current.priceFrom) > Number(current.priceTo)
        ) {
            return '«От» не может быть больше «До»';
        }
        return true;
    };

    const revalidateRange = () => {
        void trigger(['priceFrom', 'priceTo']);
    };

    const handleReset = () => {
        reset(toFormValues(EMPTY_SEARCH_FILTERS));
        clearErrors();
        lastSent.current = EMPTY_SEARCH_FILTERS;
        onChange(EMPTY_SEARCH_FILTERS);
    };

    const handleMobileDraftReset = () => {
        reset(toFormValues(EMPTY_SEARCH_FILTERS));
        clearErrors();
    };

    const handleMobileOpen = () => {
        if (dismissTimerRef.current) {
            clearTimeout(dismissTimerRef.current);
            dismissTimerRef.current = null;
        }
        dragStateRef.current = null;
        setIsDragging(false);
        setIsDismissing(false);
        setDragOffsetY(0);
        setDragProgress(0);
        setMobileSheetOpen(true);
    };

    const finishMobileClose = (rollbackDraft: boolean) => {
        if (dismissTimerRef.current) {
            clearTimeout(dismissTimerRef.current);
            dismissTimerRef.current = null;
        }
        dragStateRef.current = null;
        if (rollbackDraft) {
            reset(toFormValues(filters));
            clearErrors();
            lastSent.current = filters;
        }
        setMobileSheetOpen(false);
    };

    const requestMobileClose = (rollbackDraft = true) => {
        if (isDismissing) return;

        const sheetHeight = sheetRef.current?.offsetHeight || 500;
        dragStateRef.current = null;
        setIsDragging(false);
        setIsDismissing(true);
        setDragOffsetY(sheetHeight);
        setDragProgress(1);

        dismissTimerRef.current = setTimeout(() => {
            finishMobileClose(rollbackDraft);
        }, SHEET_TRANSITION_MS + 16);
    };

    const handleSheetPointerDown = (e: PointerEvent<HTMLDivElement>) => {
        if (isDismissing || e.button !== 0) return;
        if ((e.target as HTMLElement).closest('button')) return;

        const sheetHeight = sheetRef.current?.offsetHeight || 400;
        const now = performance.now();

        e.currentTarget.setPointerCapture(e.pointerId);
        dragStateRef.current = {
            pointerId: e.pointerId,
            startY: e.clientY,
            sheetHeight,
            currentY: 0,
            sampleY: e.clientY,
            sampleTime: now,
            prevSampleY: e.clientY,
            prevSampleTime: now,
        };
        setIsDragging(true);
    };

    const handleSheetPointerMove = (e: PointerEvent<HTMLDivElement>) => {
        const drag = dragStateRef.current;
        if (!drag || drag.pointerId !== e.pointerId) return;

        const deltaY = Math.max(0, e.clientY - drag.startY);
        const now = performance.now();

        if (now - drag.sampleTime >= 16) {
            drag.prevSampleY = drag.sampleY;
            drag.prevSampleTime = drag.sampleTime;
            drag.sampleY = e.clientY;
            drag.sampleTime = now;
        }

        drag.currentY = deltaY;
        setDragOffsetY(deltaY);
        setDragProgress(Math.min(1, deltaY / drag.sheetHeight));
    };

    const handleSheetPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
        const drag = dragStateRef.current;
        if (!drag || drag.pointerId !== e.pointerId) return;

        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }

        const now = performance.now();
        const elapsed = now - drag.prevSampleTime;
        const velocity = elapsed > 0 ? (e.clientY - drag.prevSampleY) / elapsed : 0;
        const offsetY = drag.currentY;
        const distanceThreshold = Math.min(SWIPE_CLOSE_MIN_PX, drag.sheetHeight * 0.25);

        dragStateRef.current = null;
        setIsDragging(false);

        const shouldDismiss =
            e.type === 'pointerup' &&
            (offsetY >= distanceThreshold ||
                (velocity > SWIPE_FLICK_VELOCITY && offsetY > SWIPE_FLICK_MIN_PX));

        if (shouldDismiss) {
            requestMobileClose(true);
        } else {
            setDragOffsetY(0);
            setDragProgress(0);
        }
    };

    const handleMobileApply = async () => {
        const isValid = await trigger(['priceFrom', 'priceTo']);
        const next = toFilters({
            priceFrom,
            priceTo,
            onlyFree,
            condition,
            delivery,
            onlyWithPhoto,
        });
        if (!isValid || !next) return;

        lastSent.current = next;
        onChangeRef.current(next);
        requestMobileClose(false);
    };

    const handleOnlyFreeChange = (checked: boolean) => {
        setValue('onlyFree', checked);
        if (checked) {
            setValue('priceFrom', '');
            setValue('priceTo', '');
            clearErrors(['priceFrom', 'priceTo']);
        }
    };

    const handlePricePreset = (from: string, to: string) => {
        const isAlreadyActive = !onlyFree && priceFrom === from && priceTo === to;
        skipDebounceRef.current = true;
        setValue('onlyFree', false);
        setValue('priceFrom', isAlreadyActive ? '' : from);
        setValue('priceTo', isAlreadyActive ? '' : to);
        clearErrors(['priceFrom', 'priceTo']);
    };

    const handleClearPrice = () => {
        skipDebounceRef.current = true;
        setValue('onlyFree', false);
        setValue('priceFrom', '');
        setValue('priceTo', '');
        clearErrors(['priceFrom', 'priceTo']);
    };

    const handleRemoveChip = (key: ChipKey) => {
        if (key === 'price' || key === 'onlyFree') {
            handleClearPrice();
        } else if (key === 'condition') {
            setValue('condition', 'any');
        } else if (key === 'delivery') {
            setValue('delivery', 'any');
        } else if (key === 'onlyWithPhoto') {
            setValue('onlyWithPhoto', false);
        }
    };

    const appliedForm = toFormValues(filters);
    const hasAppliedFilters = hasActiveSearchFilters(filters);
    const hasDraftChanges =
        priceFrom.trim() !== appliedForm.priceFrom ||
        priceTo.trim() !== appliedForm.priceTo ||
        onlyFree !== appliedForm.onlyFree ||
        condition !== appliedForm.condition ||
        delivery !== appliedForm.delivery ||
        onlyWithPhoto !== appliedForm.onlyWithPhoto;
    const hasDraftValues =
        priceFrom.trim() !== '' ||
        priceTo.trim() !== '' ||
        onlyFree ||
        condition !== 'any' ||
        delivery !== 'any' ||
        onlyWithPhoto;

    // Пока открыта мобильная шторка, чипсы и бейдж на странице отражают применённые фильтры.
    const chipSource = mobileSheetOpen
        ? appliedForm
        : { priceFrom, priceTo, onlyFree, condition, delivery, onlyWithPhoto };
    const chipPriceError = mobileSheetOpen ? undefined : priceError;

    const activeChips: ActiveChip[] = [];
    if (chipSource.onlyFree) {
        activeChips.push({ key: 'onlyFree', label: 'Только халява', isFree: true });
    } else if (chipSource.priceFrom !== '' || chipSource.priceTo !== '') {
        const parts: string[] = [];
        if (chipSource.priceFrom !== '' && validatePrice(chipSource.priceFrom) === true) {
            parts.push(`от ${formatPrice(Number(chipSource.priceFrom))} ₽`);
        }
        if (chipSource.priceTo !== '' && validatePrice(chipSource.priceTo) === true) {
            parts.push(`до ${formatPrice(Number(chipSource.priceTo))} ₽`);
        }
        if (parts.length > 0 && !chipPriceError) {
            activeChips.push({ key: 'price', label: `Цена: ${parts.join(' ')}` });
        }
    }
    if (chipSource.condition !== 'any') {
        activeChips.push({
            key: 'condition',
            label: `Состояние: ${chipSource.condition === 'new' ? 'Новый' : 'Б/У'}`,
        });
    }
    if (chipSource.delivery !== 'any') {
        activeChips.push({
            key: 'delivery',
            label: `Доставка: ${chipSource.delivery === 'pickup' ? 'Самовывоз' : 'ТК'}`,
        });
    }
    if (chipSource.onlyWithPhoto) {
        activeChips.push({ key: 'onlyWithPhoto', label: 'Только с фото' });
    }

    const activeCount = activeChips.length;

    const hasPriceRange = !onlyFree && (priceFrom !== '' || priceTo !== '') && !priceError;
    const pricePillLabel = onlyFree
        ? 'Халява (0 ₽)'
        : hasPriceRange
          ? `Цена: ${priceFrom ? formatPrice(Number(priceFrom)) : '0'}–${priceTo ? formatPrice(Number(priceTo)) : '∞'} ₽`
          : 'Цена';

    const conditionPillLabel =
        condition === 'any' ? 'Состояние' : condition === 'new' ? 'Новый' : 'Б/У';

    const deliveryPillLabel =
        delivery === 'any' ? 'Доставка' : delivery === 'pickup' ? 'Самовывоз' : 'ТК';

    const priceFieldsContent = (
        <div className={styles.priceContent}>
            <div className={styles.priceRange}>
                <TextInput
                    className={styles.priceInput}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    placeholder="От"
                    aria-label="Цена от"
                    disabled={onlyFree}
                    isError={!!errors.priceFrom}
                    {...register('priceFrom', {
                        validate: validatePrice,
                        onChange: revalidateRange,
                    })}
                />
                <span className={styles.priceDash}>—</span>
                <TextInput
                    className={styles.priceInput}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    placeholder="До"
                    aria-label="Цена до"
                    disabled={onlyFree}
                    isError={!!errors.priceTo}
                    {...register('priceTo', {
                        validate: { price: validatePrice, range: validateRange },
                        onChange: revalidateRange,
                    })}
                />
            </div>

            {priceError && <FieldError text={priceError} />}

            <div className={styles.presets}>
                {PRICE_PRESETS.map((preset) => {
                    const isActive =
                        !onlyFree && priceFrom === preset.from && priceTo === preset.to;
                    return (
                        <button
                            key={preset.label}
                            type="button"
                            className={cn(styles.presetChip, isActive && styles.presetChip_active)}
                            onClick={() => handlePricePreset(preset.from, preset.to)}
                        >
                            {preset.label}
                        </button>
                    );
                })}
            </div>

            <button
                type="button"
                role="switch"
                aria-checked={onlyFree}
                className={cn(styles.freeToggleCard, onlyFree && styles.freeToggleCard_active)}
                onClick={() => handleOnlyFreeChange(!onlyFree)}
            >
                <span className={styles.freeToggleLabel}>Только халява (0 ₽)</span>
                <span className={cn(styles.switchTrack, onlyFree && styles.switchTrack_green)}>
                    <span className={styles.switchThumb} />
                </span>
            </button>
        </div>
    );

    const conditionContent = (
        <div className={styles.segmentedControl} role="radiogroup" aria-label="Состояние товара">
            {CONDITION_OPTIONS.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={condition === option.value}
                    className={cn(
                        styles.segmentedBtn,
                        condition === option.value && styles.segmentedBtn_active,
                    )}
                    onClick={() => {
                        setValue('condition', option.value);
                        setConditionOpen(false);
                    }}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );

    const deliveryContent = (
        <div className={styles.optionList} role="radiogroup" aria-label="Способ доставки">
            {DELIVERY_OPTIONS.map((option) => {
                const isSelected = delivery === option.value;
                return (
                    <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={cn(styles.optionItem, isSelected && styles.optionItem_active)}
                        onClick={() => {
                            setValue('delivery', option.value);
                            setDeliveryOpen(false);
                        }}
                    >
                        <span className={styles.radioDot} aria-hidden="true" />
                        <span>{option.label}</span>
                    </button>
                );
            })}
        </div>
    );

    return (
        <>
            {/* Desktop Sticky Horizontal Filter Bar */}
            <div className={styles.desktopBarWrapper}>
                <div className={styles.desktopBar} role="region" aria-label={ariaLabel}>
                {/* Price Popover */}
                <PopoverProvider open={priceOpen} setOpen={setPriceOpen} placement="bottom-start">
                    <PopoverDisclosure
                        className={cn(
                            styles.pillBtn,
                            hasPriceRange && styles.pillBtn_active,
                            onlyFree && styles.pillBtn_free,
                            priceOpen && styles.pillBtn_open,
                        )}
                    >
                        <span>{pricePillLabel}</span>
                        <ChevronDownIcon />
                    </PopoverDisclosure>
                    <Popover
                        gutter={8}
                        portal
                        className={cn(styles.popover, styles.popover_price)}
                    >
                        <p className={styles.popoverTitle}>Цена, ₽</p>
                        {priceFieldsContent}
                        <div className={styles.popoverFooter}>
                            <button
                                type="button"
                                className={styles.clearLink}
                                onClick={handleClearPrice}
                            >
                                Сбросить
                            </button>
                            <PopoverDismiss className={styles.popoverDoneBtn}>
                                Готово
                            </PopoverDismiss>
                        </div>
                    </Popover>
                </PopoverProvider>

                {/* Condition Popover */}
                <PopoverProvider
                    open={conditionOpen}
                    setOpen={setConditionOpen}
                    placement="bottom-start"
                >
                    <PopoverDisclosure
                        className={cn(
                            styles.pillBtn,
                            condition !== 'any' && styles.pillBtn_active,
                            conditionOpen && styles.pillBtn_open,
                        )}
                    >
                        <span>{conditionPillLabel}</span>
                        <ChevronDownIcon />
                    </PopoverDisclosure>
                    <Popover gutter={8} portal className={styles.popover}>
                        <p className={styles.popoverTitle}>Состояние товара</p>
                        {conditionContent}
                    </Popover>
                </PopoverProvider>

                {/* Delivery Popover */}
                <PopoverProvider
                    open={deliveryOpen}
                    setOpen={setDeliveryOpen}
                    placement="bottom-start"
                >
                    <PopoverDisclosure
                        className={cn(
                            styles.pillBtn,
                            delivery !== 'any' && styles.pillBtn_active,
                            deliveryOpen && styles.pillBtn_open,
                        )}
                    >
                        <span>{deliveryPillLabel}</span>
                        <ChevronDownIcon />
                    </PopoverDisclosure>
                    <Popover gutter={8} portal className={styles.popover}>
                        <p className={styles.popoverTitle}>Способ доставки</p>
                        {deliveryContent}
                    </Popover>
                </PopoverProvider>

                {/* Photo Only Toggle */}
                <button
                    type="button"
                    aria-pressed={onlyWithPhoto}
                    className={cn(styles.pillBtn, onlyWithPhoto && styles.pillBtn_active)}
                    onClick={() => setValue('onlyWithPhoto', !onlyWithPhoto)}
                >
                    С фото
                </button>

                {activeCount > 0 && (
                    <button
                        type="button"
                        className={cn(styles.clearLink, styles.desktopResetBtn)}
                        onClick={handleReset}
                    >
                        Сбросить ({activeCount})
                    </button>
                )}
                </div>
            </div>

            {/* Mobile Filter + Sort Bar (≤768px) */}
            <div className={styles.mobileBar}>
                <button
                    type="button"
                    className={styles.mobileFilterBtn}
                    onClick={handleMobileOpen}
                >
                    <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        aria-hidden="true"
                    >
                        <line x1="4" y1="6" x2="20" y2="6" />
                        <line x1="7" y1="12" x2="17" y2="12" />
                        <line x1="10" y1="18" x2="14" y2="18" />
                    </svg>
                    <span>Фильтры</span>
                    {activeCount > 0 && (
                        <span className={styles.mobileFilterBadge}>{activeCount}</span>
                    )}
                </button>

                {mobileSort && <div className={styles.mobileSortSlot}>{mobileSort}</div>}
            </div>

            {/* Mobile Bottom Sheet Dialog */}
            <Dialog
                ref={sheetRef}
                open={mobileSheetOpen}
                onClose={() => requestMobileClose(true)}
                unmountOnHide
                modal
                portal
                backdrop={
                    <div
                        className={styles.sheetBackdrop}
                        style={{
                            opacity: isDismissing ? 0 : Math.max(0, 1 - dragProgress),
                            transition: isDragging
                                ? 'none'
                                : `opacity ${SHEET_TRANSITION_MS}ms ease`,
                        }}
                    />
                }
                className={styles.sheetDialog}
                style={{
                    transform:
                        dragOffsetY > 0 ? `translateY(${dragOffsetY}px)` : 'translateY(0px)',
                    transition: isDragging
                        ? 'none'
                        : `transform ${SHEET_TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                }}
            >
                <div
                    className={styles.sheetDragArea}
                    onPointerDown={handleSheetPointerDown}
                    onPointerMove={handleSheetPointerMove}
                    onPointerUp={handleSheetPointerEnd}
                    onPointerCancel={handleSheetPointerEnd}
                >
                    <div className={styles.sheetHandle} aria-hidden="true" />
                    <div className={styles.sheetHeader}>
                        <DialogHeading className={styles.sheetTitle}>Фильтры</DialogHeading>
                        <DialogDismiss className={styles.sheetClose} aria-label="Закрыть фильтры">
                            <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.4"
                                aria-hidden="true"
                            >
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                        </DialogDismiss>
                    </div>
                </div>

                <div className={styles.sheetBody}>
                    <div className={styles.sheetSection}>
                        <div className={styles.sheetSectionTitle}>Цена, ₽</div>
                        {priceFieldsContent}
                    </div>

                    <div className={styles.sheetSection}>
                        <div className={styles.sheetSectionTitle}>Состояние</div>
                        {conditionContent}
                    </div>

                    <div className={styles.sheetSection}>
                        <div className={styles.sheetSectionTitle}>Способ доставки</div>
                        {deliveryContent}
                    </div>

                    <div className={styles.sheetSection}>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={onlyWithPhoto}
                            className={styles.switchRow}
                            onClick={() => setValue('onlyWithPhoto', !onlyWithPhoto)}
                        >
                            <span>Только с фото</span>
                            <span
                                className={cn(
                                    styles.switchTrack,
                                    onlyWithPhoto && styles.switchTrack_blue,
                                )}
                            >
                                <span className={styles.switchThumb} />
                            </span>
                        </button>
                    </div>
                </div>

                <div className={styles.sheetFooter}>
                    {hasDraftChanges ? (
                        <>
                            <button
                                type="button"
                                className={styles.sheetResetBtn}
                                onClick={handleMobileDraftReset}
                                disabled={!hasDraftValues}
                            >
                                Сбросить
                            </button>
                            <button
                                type="button"
                                className={styles.sheetApplyBtn}
                                onClick={() => void handleMobileApply()}
                            >
                                Показать
                            </button>
                        </>
                    ) : (
                        <>
                            {hasAppliedFilters && (
                                <button
                                    type="button"
                                    className={styles.sheetResetBtn}
                                    onClick={handleMobileDraftReset}
                                >
                                    Сбросить
                                </button>
                            )}
                            <button
                                type="button"
                                className={styles.sheetCloseBtn}
                                onClick={() => requestMobileClose(true)}
                            >
                                Закрыть
                            </button>
                        </>
                    )}
                </div>
            </Dialog>

            {/* Active Filter Chips Bar */}
            {activeChips.length > 0 && (
                <div className={styles.activeChipsBar} aria-label="Активные фильтры">
                    {activeChips.map((chip) => (
                        <span
                            key={chip.key}
                            className={cn(styles.activeChip, chip.isFree && styles.activeChip_free)}
                        >
                            <span>{chip.label}</span>
                            <button
                                type="button"
                                className={styles.chipRemoveBtn}
                                aria-label={`Убрать фильтр: ${chip.label}`}
                                onClick={() => handleRemoveChip(chip.key)}
                            >
                                <svg
                                    width="10"
                                    height="10"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.8"
                                    strokeLinecap="round"
                                    aria-hidden="true"
                                >
                                    <line x1="18" y1="6" x2="6" y2="18" />
                                    <line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                            </button>
                        </span>
                    ))}
                    <button
                        type="button"
                        className={styles.clearLink}
                        onClick={handleReset}
                    >
                        Сбросить все
                    </button>
                </div>
            )}
        </>
    );
};

export default SearchFilterBar;
