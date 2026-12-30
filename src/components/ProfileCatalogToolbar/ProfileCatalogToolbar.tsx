"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import cn from "clsx";
import SearchIcon from "../../../public/icons/search.svg";
import TextInput from "@/components/ui/TextInput/TextInput";
import Select, { type SelectOption } from "@/components/ui/Select/Select";
import type { UserProfileStats } from "@/lib/users";
import {
    buildProfileProductsUrl,
    type ParsedProfileFilters,
    type ProfileConditionFilter,
    type ProfileProductStatus,
} from "@/lib/profile-filters";
import styles from "./ProfileCatalogToolbar.module.scss";

type ProfileCatalogToolbarProps = {
    filters: ParsedProfileFilters;
    stats: UserProfileStats;
    showStatusFilters?: boolean;
};

type ConditionSelectValue = ProfileConditionFilter | "all";

const CONDITION_OPTIONS: SelectOption<ConditionSelectValue>[] = [
    { value: "all", label: "Любое состояние" },
    { value: "new", label: "Новое" },
    { value: "used", label: "Б/у" },
    { value: "free", label: "Бесплатно" },
];

const STATUS_OPTIONS: Array<{
    value: ProfileProductStatus | "all";
    label: string;
    dotClass?: string;
    countKey: keyof Pick<
        UserProfileStats,
        "all" | "approved" | "pending" | "hidden" | "rejected"
    >;
}> = [
    { value: "all", label: "Все", countKey: "all" },
    {
        value: "approved",
        label: "Активные",
        dotClass: "dotApproved",
        countKey: "approved",
    },
    {
        value: "pending",
        label: "На модерации",
        dotClass: "dotPending",
        countKey: "pending",
    },
    {
        value: "hidden",
        label: "Скрытые",
        dotClass: "dotHidden",
        countKey: "hidden",
    },
    {
        value: "rejected",
        label: "Отклонённые",
        dotClass: "dotRejected",
        countKey: "rejected",
    },
];

export default function ProfileCatalogToolbar({
    filters,
    stats,
    showStatusFilters = false,
}: ProfileCatalogToolbarProps) {
    const router = useRouter();
    const pathname = usePathname();
    const [searchValue, setSearchValue] = useState(filters.search);
    const [prevPropSearch, setPrevPropSearch] = useState(filters.search);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    if (filters.search !== prevPropSearch) {
        setPrevPropSearch(filters.search);
        setSearchValue(filters.search);
    }

    useEffect(() => {
        return () => {
            if (debounceRef.current) {
                clearTimeout(debounceRef.current);
            }
        };
    }, []);

    const navigateWithFilters = (next: ParsedProfileFilters) => {
        const nextUrl = buildProfileProductsUrl(pathname, next);
        router.replace(nextUrl, { scroll: false });
    };

    const handleSearchChange = (value: string) => {
        setSearchValue(value);
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }
        debounceRef.current = setTimeout(() => {
            navigateWithFilters({
                ...filters,
                search: value.trim().slice(0, 100),
            });
        }, 300);
    };

    const handleConditionChange = (value: ConditionSelectValue) => {
        const nextCondition: ProfileConditionFilter | undefined =
            value === "all" ? undefined : value;

        navigateWithFilters({
            ...filters,
            search: searchValue.trim().slice(0, 100),
            condition: nextCondition,
        });
    };

    const handleStatusChange = (value: ProfileProductStatus | "all") => {
        navigateWithFilters({
            ...filters,
            search: searchValue.trim().slice(0, 100),
            status: value === "all" ? undefined : value,
        });
    };

    const activeStatus = filters.status ?? "all";

    return (
        <div className={styles.toolbar}>
            <div className={styles.searchFilterRow}>
                <div className={styles.localSearch}>
                    <SearchIcon
                        className={styles.searchIcon}
                        aria-hidden="true"
                    />
                    <TextInput
                        type="search"
                        className={styles.searchInputWrap}
                        placeholder="Поиск по объявлениям..."
                        value={searchValue}
                        maxLength={100}
                        onChange={(event) =>
                            handleSearchChange(event.target.value)
                        }
                        aria-label="Поиск по объявлениям"
                    />
                </div>

                <Select<ConditionSelectValue>
                    options={CONDITION_OPTIONS}
                    value={filters.condition ?? "all"}
                    onChange={handleConditionChange}
                    className={styles.conditionSelectField}
                    classNames={{
                        select: styles.conditionSelectButton,
                        item: styles.conditionSelectItem,
                    }}
                    aria-label="Фильтр по состоянию"
                />
            </div>

            {showStatusFilters && (
                <div
                    className={styles.statusPills}
                    role="tablist"
                    aria-label="Фильтр по статусу объявлений"
                >
                    {STATUS_OPTIONS.map((option) => {
                        const isActive = activeStatus === option.value;
                        const count = stats[option.countKey];

                        return (
                            <button
                                key={option.value}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                className={cn(styles.statusPill, {
                                    [styles.statusPill_active]: isActive,
                                })}
                                onClick={() => handleStatusChange(option.value)}
                            >
                                {option.dotClass && (
                                    <span
                                        className={cn(
                                            styles.statusDot,
                                            styles[option.dotClass],
                                        )}
                                        aria-hidden="true"
                                    />
                                )}
                                <span>
                                    {option.label} ({count})
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
