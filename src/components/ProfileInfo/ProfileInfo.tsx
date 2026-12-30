"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import cn from "clsx";
import DefaultUserIcon from "../../../public/icons/fisherman.svg";
import LocationIcon from "../../../public/icons/location.svg";
import CalendarIcon from "../../../public/icons/calendar.svg";
import EditIcon from "../../../public/icons/edit.svg";
import ShareIcon from "../../../public/icons/share.svg";
import CheckmarkIcon from "../../../public/icons/checkmark.svg";
import BoxIcon from "../../../public/icons/box.svg";
import HeartIcon from "../../../public/icons/heart.svg";
import TelegramIcon from "../../../public/icons/telegram.svg";
import { Button } from "@/components/ui/Button/Button";
import PopupEditProfile from "@/components/PopupEditProfile/PopupEditProfile";
import type { PublicUserProfile, UserProfileStats } from "@/lib/users";
import styles from "./ProfileInfo.module.scss";

const MONTHS_GENITIVE_RU = [
    "января",
    "февраля",
    "марта",
    "апреля",
    "мая",
    "июня",
    "июля",
    "августа",
    "сентября",
    "октября",
    "ноября",
    "декабря",
];

function formatRegisteredSince(isoDate: string | null): string | null {
    if (!isoDate) return null;
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return null;
    const month = MONTHS_GENITIVE_RU[date.getMonth()];
    return `С ${month} ${date.getFullYear()}`;
}

type ProfileInfoProps = {
    profile: PublicUserProfile;
    stats: UserProfileStats;
    isOwnProfile: boolean;
};

const ProfileInfo = ({ profile, stats, isOwnProfile }: ProfileInfoProps) => {
    const pathname = usePathname();
    const [editOpen, setEditOpen] = useState(false);
    const [aboutExpanded, setAboutExpanded] = useState(false);
    const [copied, setCopied] = useState(false);
    const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (copyTimerRef.current) {
                clearTimeout(copyTimerRef.current);
            }
        };
    }, []);

    const avatarUrl = profile.photoUrl?.trim();
    const profileName = profile.username?.trim() || "Пользователь";
    const city = profile.city?.trim();
    const about = profile.about?.trim();
    const registeredSince = formatRegisteredSince(profile.createdAt);
    const shouldOfferAboutToggle = Boolean(about && about.length > 90);

    const handleShare = async () => {
        const shareUrl = `${window.location.origin}/user/${encodeURIComponent(profile.id)}`;

        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(shareUrl);
            }
            setCopied(true);
            if (copyTimerRef.current) {
                clearTimeout(copyTimerRef.current);
            }
            copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
        } catch {
            // Clipboard access may be blocked in insecure contexts
        }
    };

    const tabs = [
        {
            title: "Мои объявления",
            href: "/profile",
            count: stats.all,
            icon: BoxIcon,
        },
        {
            title: "Избранное",
            href: "/profile/favorites",
            count: stats.favorites,
            icon: HeartIcon,
        },
    ];

    return (
        <section className={styles.profileCard}>
            <div className={styles.main}>
                <div className={styles.left}>
                    <div className={styles.avatar}>
                        {avatarUrl ? (
                            <Image
                                className={styles.avatarImage}
                                src={avatarUrl}
                                alt={`Аватар ${profileName}`}
                                width={68}
                                height={68}
                                unoptimized
                            />
                        ) : (
                            <DefaultUserIcon
                                className={styles.defaultIcon}
                                aria-hidden="true"
                            />
                        )}
                    </div>

                    <div className={styles.info}>
                        <div className={styles.titleRow}>
                            <h1 className={styles.name}>{profileName}</h1>
                            <span className={styles.activeChip}>
                                {stats.approved} активных
                            </span>
                            {city && (
                                <span className={styles.metaItem}>
                                    <LocationIcon
                                        className={styles.metaIcon}
                                        aria-hidden="true"
                                    />
                                    <span>{city}</span>
                                </span>
                            )}
                            {registeredSince && (
                                <span className={styles.metaItem}>
                                    <CalendarIcon
                                        className={styles.metaIcon}
                                        aria-hidden="true"
                                    />
                                    <span>{registeredSince}</span>
                                </span>
                            )}
                        </div>

                        {about && (
                            <div className={styles.aboutWrap}>
                                <p
                                    className={cn(styles.about, {
                                        [styles.about_clamped]:
                                            shouldOfferAboutToggle &&
                                            !aboutExpanded,
                                    })}
                                >
                                    {about}
                                </p>
                                {shouldOfferAboutToggle && (
                                    <button
                                        type="button"
                                        className={styles.aboutToggle}
                                        onClick={() =>
                                            setAboutExpanded((prev) => !prev)
                                        }
                                    >
                                        {aboutExpanded
                                            ? "Свернуть"
                                            : "Читать полностью"}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                <div className={styles.actions}>
                    {isOwnProfile ? (
                        <Button
                            view="secondary"
                            className={styles.editButton}
                            onClick={() => setEditOpen(true)}
                        >
                            <span className={styles.buttonInner}>
                                <EditIcon
                                    className={styles.actionIcon}
                                    aria-hidden="true"
                                />
                                <span>Редактировать</span>
                            </span>
                        </Button>
                    ) : (
                        <Button className={styles.writeButton}>
                            <span className={styles.buttonInner}>
                                <TelegramIcon
                                    className={styles.actionIcon}
                                    aria-hidden="true"
                                />
                                <span>Написать продавцу</span>
                            </span>
                        </Button>
                    )}

                    <Button
                        view="secondary"
                        className={cn(styles.shareButton, {
                            [styles.shareButton_copied]: copied,
                        })}
                        onClick={() => void handleShare()}
                        title={
                            copied
                                ? "Ссылка скопирована"
                                : "Поделиться профилем"
                        }
                        aria-label={
                            copied
                                ? "Ссылка скопирована"
                                : "Поделиться профилем"
                        }
                    >
                        {copied ? (
                            <CheckmarkIcon
                                className={styles.actionIcon}
                                aria-hidden="true"
                            />
                        ) : (
                            <ShareIcon
                                className={styles.actionIcon}
                                aria-hidden="true"
                            />
                        )}
                    </Button>
                </div>
            </div>

            <div className={styles.footerTabs}>
                {isOwnProfile ? (
                    <nav className={styles.tabsRow} aria-label="Разделы профиля">
                        {tabs.map((tab) => {
                            const isActive = pathname === tab.href;
                            const Icon = tab.icon;

                            return (
                                <Link
                                    key={tab.href}
                                    href={tab.href}
                                    className={cn(styles.tabLink, {
                                        [styles.tabLink_active]: isActive,
                                    })}
                                >
                                    <Icon
                                        className={styles.tabIcon}
                                        aria-hidden="true"
                                    />
                                    <span>{tab.title}</span>
                                    <span className={styles.tabCount}>
                                        {tab.count}
                                    </span>
                                </Link>
                            );
                        })}
                    </nav>
                ) : (
                    <div className={styles.publicHeading}>
                        Объявления продавца ({stats.approved})
                    </div>
                )}
            </div>

            {isOwnProfile && (
                <PopupEditProfile
                    open={editOpen}
                    setOpen={setEditOpen}
                    profile={profile}
                />
            )}
        </section>
    );
};

export default ProfileInfo;
