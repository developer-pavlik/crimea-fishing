import {
    getAdminProductsPage,
    InvalidAdminProductsCursorError,
    isValidAdminProductsCategoryFilter,
    isValidAdminProductsSellerFilter,
} from "@/lib/admin-products";
import { checkAdminUsersAccess } from "@/lib/admin-users";
import {
    DEFAULT_ADMIN_PRODUCTS_CATEGORY,
    DEFAULT_ADMIN_PRODUCTS_CONDITION,
    DEFAULT_ADMIN_PRODUCTS_SELLER,
    DEFAULT_ADMIN_PRODUCTS_SORT,
    DEFAULT_ADMIN_PRODUCTS_STATUS,
    DEFAULT_ADMIN_PRODUCTS_VISIBILITY,
    isAdminProductsConditionFilter,
    isAdminProductsSort,
    isAdminProductsStatusFilter,
    isAdminProductsVisibilityFilter,
    normalizeAdminProductsSearch,
} from "@/types/admin-products";

export async function GET(request: Request) {
    try {
        const access = await checkAdminUsersAccess();

        if (access === "unauthorized") {
            return Response.json(
                { error: "Необходимо войти в аккаунт." },
                { status: 401 },
            );
        }

        if (access === "forbidden") {
            return Response.json(
                { error: "Недостаточно прав для просмотра товаров." },
                { status: 403 },
            );
        }

        const searchParams = new URL(request.url).searchParams;
        const cursor = searchParams.get("cursor");
        const statusValue = searchParams.get("status");
        const visibilityValue = searchParams.get("visibility");
        const categoryValue = searchParams.get("category");
        const sellerValue = searchParams.get("seller");
        const conditionValue = searchParams.get("condition");
        const sortValue = searchParams.get("sort");
        const includeCounts = searchParams.get("includeCounts") === "1";
        const search = normalizeAdminProductsSearch(searchParams.get("search"));

        if (statusValue !== null && !isAdminProductsStatusFilter(statusValue)) {
            return Response.json(
                { error: "Некорректный фильтр статуса модерации." },
                { status: 400 },
            );
        }

        if (
            visibilityValue !== null &&
            !isAdminProductsVisibilityFilter(visibilityValue)
        ) {
            return Response.json(
                { error: "Некорректный фильтр видимости." },
                { status: 400 },
            );
        }

        if (
            categoryValue !== null &&
            !isValidAdminProductsCategoryFilter(categoryValue)
        ) {
            return Response.json(
                { error: "Некорректный фильтр категории." },
                { status: 400 },
            );
        }

        if (
            sellerValue !== null &&
            !isValidAdminProductsSellerFilter(sellerValue)
        ) {
            return Response.json(
                { error: "Некорректный фильтр пользователя." },
                { status: 400 },
            );
        }

        if (
            conditionValue !== null &&
            !isAdminProductsConditionFilter(conditionValue)
        ) {
            return Response.json(
                { error: "Некорректный фильтр состояния товара." },
                { status: 400 },
            );
        }

        if (sortValue !== null && !isAdminProductsSort(sortValue)) {
            return Response.json(
                { error: "Некорректная сортировка товаров." },
                { status: 400 },
            );
        }

        const page = await getAdminProductsPage({
            cursor,
            search,
            status: statusValue ?? DEFAULT_ADMIN_PRODUCTS_STATUS,
            visibility: visibilityValue ?? DEFAULT_ADMIN_PRODUCTS_VISIBILITY,
            category: categoryValue ?? DEFAULT_ADMIN_PRODUCTS_CATEGORY,
            seller: sellerValue ?? DEFAULT_ADMIN_PRODUCTS_SELLER,
            condition: conditionValue ?? DEFAULT_ADMIN_PRODUCTS_CONDITION,
            sort: sortValue ?? DEFAULT_ADMIN_PRODUCTS_SORT,
            includeCounts,
        });

        return Response.json(page);
    } catch (error) {
        if (error instanceof InvalidAdminProductsCursorError) {
            return Response.json({ error: error.message }, { status: 400 });
        }

        console.error("Failed to load admin products page", error);
        return Response.json(
            { error: "Не удалось загрузить товары. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}
