import { getAccessSession } from "@/lib/auth";
import { getProductPage, InvalidProductCursorError } from "@/lib/products";
import { parseProfileFiltersFromSearchParams } from "@/lib/profile-filters";

export async function GET(request: Request) {
    const session = await getAccessSession();

    if (!session) {
        return Response.json(
            { error: "Для просмотра своих товаров необходимо войти в аккаунт." },
            { status: 401 },
        );
    }

    const searchParams = new URL(request.url).searchParams;
    const cursor = searchParams.get("cursor");
    const filters = parseProfileFiltersFromSearchParams(searchParams, {
        allowStatus: true,
    });

    try {
        const page = await getProductPage({
            cursor,
            viewerId: session.userId,
            sellerId: session.userId,
            includeUnapproved: true,
            category: filters.condition,
            status: filters.status,
            search: filters.search,
        });
        return Response.json(page);
    } catch (error) {
        if (error instanceof InvalidProductCursorError) {
            return Response.json({ error: error.message }, { status: 400 });
        }

        console.error("Failed to load the next profile product page", error);
        return Response.json(
            { error: "Не удалось загрузить товары. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}
