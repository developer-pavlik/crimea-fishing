import {
    checkAdminUsersAccess,
    getAdminUsersPage,
    InvalidAdminUsersCursorError,
} from "@/lib/admin-users";
import {
    DEFAULT_ADMIN_USERS_RESTRICTION,
    DEFAULT_ADMIN_USERS_ROLE,
    DEFAULT_ADMIN_USERS_SORT,
    isAdminUsersRestrictionFilter,
    isAdminUsersRoleFilter,
    isAdminUsersSort,
    normalizeAdminUsersSearch,
} from "@/types/admin-users";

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
                { error: "Недостаточно прав для просмотра пользователей." },
                { status: 403 },
            );
        }

        const searchParams = new URL(request.url).searchParams;
        const cursor = searchParams.get("cursor");
        const roleValue = searchParams.get("role");
        const restrictionValue = searchParams.get("restriction");
        const sortValue = searchParams.get("sort");
        const search = normalizeAdminUsersSearch(searchParams.get("search"));

        if (roleValue !== null && !isAdminUsersRoleFilter(roleValue)) {
            return Response.json(
                { error: "Некорректный фильтр роли." },
                { status: 400 },
            );
        }

        if (
            restrictionValue !== null &&
            !isAdminUsersRestrictionFilter(restrictionValue)
        ) {
            return Response.json(
                { error: "Некорректный фильтр ограничений." },
                { status: 400 },
            );
        }

        if (sortValue !== null && !isAdminUsersSort(sortValue)) {
            return Response.json(
                { error: "Некорректная сортировка пользователей." },
                { status: 400 },
            );
        }

        const page = await getAdminUsersPage({
            cursor,
            search,
            role: roleValue ?? DEFAULT_ADMIN_USERS_ROLE,
            restriction: restrictionValue ?? DEFAULT_ADMIN_USERS_RESTRICTION,
            sort: sortValue ?? DEFAULT_ADMIN_USERS_SORT,
        });

        return Response.json(page);
    } catch (error) {
        if (error instanceof InvalidAdminUsersCursorError) {
            return Response.json({ error: error.message }, { status: 400 });
        }

        console.error("Failed to load admin users page", error);
        return Response.json(
            { error: "Не удалось загрузить пользователей. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}
