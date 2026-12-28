import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Product from "@/components/Product/Product";
import { getAccessSession } from "@/lib/auth";
import {
    getProductById,
    ProductDetailsQueryError,
} from "@/lib/products";

interface ProductPageProps {
    params: Promise<{ id: string }>;
}

async function loadProduct(id: string) {
    const session = await getAccessSession();
    return getProductById(id, session?.userId);
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
    const { id } = await params;

    try {
        const product = await loadProduct(id);

        return {
            title: product?.title ?? "Товар",
        };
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
    let product;

    try {
        product = await getProductById(id, session?.userId);
    } catch (error) {
        if (error instanceof ProductDetailsQueryError) {
            console.error("Failed to load product page", error.cause);
        }

        throw error;
    }

    if (!product) {
        notFound();
    }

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
            publishedAtLabel={formatPublishedAt(product.publishedAt)}
            author={product.author}
        />
    );
}
