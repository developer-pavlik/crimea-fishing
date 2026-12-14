'use client';

import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination, EffectFade } from 'swiper/modules';
import Image from 'next/image';

import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/effect-fade';

import styles from './BannerSlider.module.scss';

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
}: BannerSliderProps) => {
    if (banners.length === 0) {
        return null;
    }

    if (banners.length === 1) {
        return (
            <div className={styles.slider}>
                <div className={styles.slide}>
                    <BannerSlideContent banner={banners[0]} sizes={sizes} />
                </div>
            </div>
        );
    }

    return (
        <Swiper
            className={styles.slider}
            modules={[Autoplay, Pagination, EffectFade]}
            effect="fade"
            fadeEffect={{ crossFade: true }}
            pagination={{ clickable: true }}
            autoplay={{ delay, disableOnInteraction: false }}
            loop
            speed={600}
        >
            {banners.map((banner) => (
                <SwiperSlide key={banner.id ?? banner.src} className={styles.slide}>
                    <BannerSlideContent banner={banner} sizes={sizes} />
                </SwiperSlide>
            ))}
        </Swiper>
    );
};

export default BannerSlider;
