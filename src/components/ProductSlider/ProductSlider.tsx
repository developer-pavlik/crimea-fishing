"use client"

import React, { useState } from 'react'
import styles from './ProductSlider.module.scss'
import Image from 'next/image';
import { Swiper, SwiperSlide } from 'swiper/react';
import type { Swiper as SwiperInstance } from 'swiper';
import { Thumbs, FreeMode, Navigation } from 'swiper/modules';
import PrevIcon from '../../../public/icons/prev.svg';
import NextIcon from '../../../public/icons/next.svg';
import 'swiper/css';
import 'swiper/css/free-mode';
import cn from 'clsx'


export interface ProductSliderProps {
    imagesUrl: string[];
}

const ProductSlider: React.FC<ProductSliderProps> = ({ imagesUrl }) => {
    const [thumbsSwiper, setThumbsSwiper] = useState<SwiperInstance | null>(null);
    const [activeIndex, setActiveIndex] = useState(0);
    const hasMultipleImages = imagesUrl.length > 1;

    return (
        <div className={styles.productSlider}>
            <div className={styles.productSliderInner}>
                <Swiper
                    className={styles.slider}
                    modules={[Thumbs, Navigation]}
                    navigation={
                        hasMultipleImages
                            ? {
                                  nextEl: '.productSliderButtonNext',
                                  prevEl: '.productSliderButtonPrev',
                              }
                            : false
                    }
                    slidesPerView={1}
                    thumbs={{
                        swiper:
                            hasMultipleImages && thumbsSwiper && !thumbsSwiper.destroyed
                                ? thumbsSwiper
                                : null,
                    }}
                    onSlideChange={(swiper) => setActiveIndex(swiper.activeIndex)}
                >
                    {imagesUrl.map((imageUrl, index) => (
                        <SwiperSlide key={`${imageUrl}-${index}`}>
                            <Image
                                src={imageUrl}
                                alt={`Изображение товара ${index + 1}`}
                                className={styles.image}
                                fill
                                priority={index === 0}
                            />
                        </SwiperSlide>
                    ))}
                </Swiper>
                {hasMultipleImages && (
                    <>
                        <button
                            type="button"
                            aria-label="Предыдущее фото"
                            className={cn('productSliderButtonPrev', styles.sliderButtonPrev)}
                        >
                            <PrevIcon className={styles.sliderButtonIcon} aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            aria-label="Следующее фото"
                            className={cn('productSliderButtonNext', styles.sliderButtonNext)}
                        >
                            <NextIcon className={styles.sliderButtonIcon} aria-hidden="true" />
                        </button>
                        <div className={styles.counter} aria-live="polite">
                            {activeIndex + 1} / {imagesUrl.length}
                        </div>
                    </>
                )}
            </div>
            {hasMultipleImages && (
                <Swiper
                    className={styles.thumbs}
                    modules={[Thumbs, FreeMode]}
                    onSwiper={setThumbsSwiper}
                    spaceBetween={10}
                    slidesPerView={4}
                    breakpoints={{
                        480: { slidesPerView: 5, spaceBetween: 10 },
                        768: { slidesPerView: 6, spaceBetween: 12 },
                    }}
                    freeMode={true}
                    watchSlidesProgress={true}
                >
                    {imagesUrl.map((imageUrl, index) => (
                        <SwiperSlide className={styles.thumb} key={`${imageUrl}-${index}`}>
                            <div className={styles.thumbInner}>
                                <Image
                                    src={imageUrl}
                                    alt={`Миниатюра изображения ${index + 1}`}
                                    className={styles.thumbImage}
                                    fill
                                />
                            </div>
                        </SwiperSlide>
                    ))}
                </Swiper>
            )}
        </div>
    )
}

export default ProductSlider
