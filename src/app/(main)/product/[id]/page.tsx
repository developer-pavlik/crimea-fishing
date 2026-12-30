import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HiddenProductStub from "@/components/HiddenProductStub/HiddenProductStub";
import Product from "@/components/Product/Product";
import { getAccessSession } from "@/lib/auth";
import {
    getProductViewById,
    ProductDetailsQueryError,
} from "@/lib/products";

interface ProductPageProps {
    params: Promise<{ id: string }>;
}

async function loadProductView(id: string) {
    const session = await getAccessSession();
    return getProductViewById(id, session?.userId);
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
    const { id } = await params;

    try {
        const view = await loadProductView(id);

        if (view.status === "hidden") {
            return {
                title: "Объявление скрыто",
                robots: { index: false, follow: false },
            };
        }

        if (view.status === "found") {
            return {
                title: view.product.title,
                ...(view.product.isHidden
                    ? { robots: { index: false, follow: false } }
                    : {}),
            };
        }

        return { title: "Товар" };
    } catch {
        return { title: "Товар" };
    }
}

const MOSCOW_TIME_ZONE = "Europe/Moscow";

function formatPublishedAt(publishedAt: string | null): string | null {
    if (!publishedAt) {
        return null;
    }

    const date = new Date(publishedAt);
    if (Number.isNaN(date.getTime())) {
        return null;
    }

    const yearFormatter = new Intl.DateTimeFormat("ru-RU", {
        year: "numeric",
        timeZone: MOSCOW_TIME_ZONE,
    });
    const pubYear = yearFormatter.format(date);
    const currentYear = yearFormatter.format(new Date());

    const dayMonth = new Intl.DateTimeFormat("ru-RU", {
        day: "numeric",
        month: "long",
        timeZone: MOSCOW_TIME_ZONE,
    }).format(date);

    return pubYear === currentYear
        ? `Опубликовано ${dayMonth}`
        : `Опубликовано ${dayMonth} ${pubYear}`;
}

export default async function ProductPage({ params }: ProductPageProps) {
    const { id } = await params;
    const session = await getAccessSession();
    let view;

    try {
        view = await getProductViewById(id, session?.userId);
    } catch (error) {
        if (error instanceof ProductDetailsQueryError) {
            console.error("Failed to load product page", error.cause);
        }

        throw error;
    }

    if (view.status === "not_found") {
        notFound();
    }

    if (view.status === "hidden") {
        return <HiddenProductStub />;
    }

    const { product } = view;

    return (
        <Product
            id={product.id}
            title={product.title}
            price={product.price}
            condition={product.condition}
            category={product.category}
            imagesUrl={product.imagesUrl}
            description={product.description}
            specifications={product.specifications}
            deliveryMethods={product.deliveryMethods}
            inFavorites={product.isFavorite}
            isAuthenticated={Boolean(session)}
            isOwner={product.isOwner}
            canManage={product.canManage}
            moderationStatus={product.moderationStatus}
            moderationReason={product.moderationReason}
            isHidden={product.isHidden}
            publishedAtLabel={formatPublishedAt(product.publishedAt)}
            author={product.author}
        />
    );
}
