'use client';

import { useSyncExternalStore } from 'react';
import clsx from 'clsx';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination, EffectFade, FreeMode } from 'swiper/modules';
import Image from 'next/image';

import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/effect-fade';
import 'swiper/css/free-mode';

import styles from './BannerSlider.module.scss';

const MOBILE_MEDIA_QUERY = '(max-width: 768px)';

const subscribeToMobileQuery = (callback: () => void) => {
    const mql = window.matchMedia(MOBILE_MEDIA_QUERY);
    mql.addEventListener('change', callback);
    return () => mql.removeEventListener('change', callback);
};

const getIsMobileSnapshot = () => window.matchMedia(MOBILE_MEDIA_QUERY).matches;
const getIsMobileServerSnapshot = () => false;

export interface BannerSlideItem {
    id?: string;
    src: string;
    alt: string;
    href?: string | null;
    openInNewTab?: boolean;
}

interface BannerSliderProps {
    banners: BannerSlideItem[];
    sizes?: string;
    delay?: number;
    variant?: 'default' | 'square';
}

function BannerSlideContent({
    banner,
    sizes,
}: {
    banner: BannerSlideItem;
    sizes: string;
}) {
    const img = (
        <Image
            src={banner.src}
            alt={banner.alt}
            fill
            sizes={sizes}
            style={{ objectFit: 'cover' }}
        />
    );

    if (!banner.href) {
        return <div className={styles.link}>{img}</div>;
    }

    return (
        <a
            href={banner.href}
            className={styles.link}
            target={banner.openInNewTab ? '_blank' : undefined}
            rel={banner.openInNewTab ? 'noopener noreferrer' : undefined}
        >
            {img}
        </a>
    );
}

const BannerSlider = ({
    banners,
    sizes = '70vw',
    delay = 5000,
    variant = 'default',
}: BannerSliderProps) => {
    const isMobile = useSyncExternalStore(
        subscribeToMobileQuery,
        getIsMobileSnapshot,
        getIsMobileServerSnapshot,
    );

    if (banners.length === 0) {
        return null;
    }

    const isSquare = variant === 'square';

    if (banners.length === 1) {
        return (
            <div
                className={clsx(
                    styles.slider,
                    isSquare && styles.sliderSquare,
                    isSquare && styles.singleSquare,
                )}
            >
                <div className={clsx(styles.slide, isSquare && styles.slideSquare)}>
                    <BannerSlideContent banner={banners[0]} sizes={sizes} />
                </div>
            </div>
        );
    }

    if (isSquare && isMobile) {
        return (
            <Swiper
                key="square-mobile"
                className={clsx(styles.slider, styles.sliderSquare)}
                modules={[FreeMode]}
                rewind
                speed={500}
                slidesPerView={2.3}
                spaceBetween={8}
                slidesOffsetBefore={12}
                slidesOffsetAfter={12}
                freeMode={{ enabled: true }}
                breakpoints={{
                    481: {
                        slidesPerView: 3,
                        spaceBetween: 12,
                        slidesOffsetBefore: 12,
                        slidesOffsetAfter: 12,
                    },
                }}
            >
                {banners.map((banner) => (
                    <SwiperSlide
                        key={banner.id ?? banner.src}
                        className={clsx(styles.slide, styles.slideSquare)}
                    >
                        <BannerSlideContent banner={banner} sizes={sizes} />
                    </SwiperSlide>
                ))}
            </Swiper>
        );
    }

    return (
        <Swiper
            key={isSquare ? 'square-desktop' : 'default'}
            className={clsx(styles.slider, isSquare && styles.sliderSquare)}
            modules={[Autoplay, Pagination, EffectFade]}
            effect="fade"
            fadeEffect={{ crossFade: true }}
            pagination={{ clickable: true }}
            autoplay={{ delay, disableOnInteraction: false }}
            loop
            speed={600}
        >
            {banners.map((banner) => (
                <SwiperSlide
                    key={banner.id ?? banner.src}
                    className={clsx(styles.slide, isSquare && styles.slideSquare)}
                >
                    <BannerSlideContent banner={banner} sizes={sizes} />
                </SwiperSlide>
            ))}
        </Swiper>
    );
};

export default BannerSlider;
