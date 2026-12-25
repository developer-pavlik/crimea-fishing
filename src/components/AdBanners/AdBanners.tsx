import styles from "./AdBanners.module.scss";
import BannerSlider, { type BannerSlideItem } from "../BannerSlider/BannerSlider";
import { getActiveHomepageBanners } from "@/lib/banners";

export default async function AdBanners() {
    let largeSlides: BannerSlideItem[] = [];
    let smallSlides: BannerSlideItem[] = [];

    try {
        const { large, small } = await getActiveHomepageBanners();
        largeSlides = large.map((item) => ({
            id: item.id,
            src: item.imageUrl,
            alt: item.alt,
            href: item.href,
            openInNewTab: item.openInNewTab,
        }));
        smallSlides = small.map((item) => ({
            id: item.id,
            src: item.imageUrl,
            alt: item.alt,
            href: item.href,
            openInNewTab: item.openInNewTab,
        }));
    } catch (error) {
        console.error("Failed to load homepage banners", error);
    }

    return (
        <section className={styles.adBanners} aria-label="Рекламные баннеры">
            <article className={styles.featuredBanner}>
                {largeSlides.length > 0 ? (
                    <BannerSlider banners={largeSlides} />
                ) : (
                    <div className={styles.placeholder} aria-hidden="true" />
                )}
            </article>

            <article className={styles.secondaryBanner}>
                {smallSlides.length > 0 ? (
                    <BannerSlider
                        banners={smallSlides}
                        sizes="(max-width: 480px) 44vw, (max-width: 768px) 32vw, 30vw"
                        variant="square"
                    />
                ) : (
                    <div className={styles.placeholder} aria-hidden="true" />
                )}
            </article>
        </section>
    );
}
