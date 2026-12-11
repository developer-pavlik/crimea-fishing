import {
    AdminCategoryNotFoundError,
    AdminCategorySlugConflictError,
    deleteAdminCategory,
    getCategoryAdminActor,
    updateAdminCategory,
} from "@/lib/admin-categories";
import { validateAdminCategoryPayload } from "@/types/admin-categories";

interface RouteContext {
    params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
    try {
        const actorResult = await getCategoryAdminActor();

        if (actorResult.status === "unauthorized") {
            return Response.json(
                { error: "Необходимо войти в аккаунт." },
                { status: 401 },
            );
        }

        if (actorResult.status === "forbidden") {
            return Response.json(
                { error: "Недостаточно прав для редактирования категории." },
                { status: 403 },
            );
        }

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return Response.json(
                { error: "Некорректный формат запроса." },
                { status: 400 },
            );
        }

        if (!body || typeof body !== "object") {
            return Response.json(
                { error: "Некорректный формат запроса." },
                { status: 400 },
            );
        }

        const payload = body as {
            name?: unknown;
            slug?: unknown;
            icon?: unknown;
            description?: unknown;
        };

        const validation = validateAdminCategoryPayload(payload);
        if (!validation.ok) {
            return Response.json(
                {
                    error: validation.error,
                    fieldErrors: validation.fieldErrors,
                },
                { status: 400 },
            );
        }

        const { id } = await context.params;
        const item = await updateAdminCategory(id, validation.data);
        return Response.json({ item });
    } catch (error) {
        if (error instanceof AdminCategoryNotFoundError) {
            return Response.json({ error: error.message }, { status: 404 });
        }

        if (error instanceof AdminCategorySlugConflictError) {
            return Response.json(
                {
                    error: error.message,
                    fieldErrors: { slug: error.message },
                },
                { status: 409 },
            );
        }

        console.error("Failed to update admin category", error);
        return Response.json(
            { error: "Не удалось сохранить изменения категории. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}

export async function DELETE(_request: Request, context: RouteContext) {
    try {
        const actorResult = await getCategoryAdminActor();

        if (actorResult.status === "unauthorized") {
            return Response.json(
                { error: "Необходимо войти в аккаунт." },
                { status: 401 },
            );
        }

        if (actorResult.status === "forbidden") {
            return Response.json(
                { error: "Недостаточно прав для удаления категории." },
                { status: 403 },
            );
        }

        const { id } = await context.params;
        const result = await deleteAdminCategory(id);
        return Response.json(result);
    } catch (error) {
        if (error instanceof AdminCategoryNotFoundError) {
            return Response.json({ error: error.message }, { status: 404 });
        }

        console.error("Failed to delete admin category", error);
        return Response.json(
            { error: "Не удалось удалить категорию. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}
