import {
    AdminCategorySlugConflictError,
    createAdminCategory,
    getAdminCategories,
    getCategoryAdminActor,
} from "@/lib/admin-categories";
import { validateAdminCategoryPayload } from "@/types/admin-categories";

export async function GET() {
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
                { error: "Недостаточно прав для управления категориями." },
                { status: 403 },
            );
        }

        const items = await getAdminCategories();
        return Response.json({ items });
    } catch (error) {
        console.error("Failed to load admin categories", error);
        return Response.json(
            { error: "Не удалось загрузить категории. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}

export async function POST(request: Request) {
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
                { error: "Недостаточно прав для создания категории." },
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

        const item = await createAdminCategory(validation.data);
        return Response.json({ item }, { status: 201 });
    } catch (error) {
        if (error instanceof AdminCategorySlugConflictError) {
            return Response.json(
                {
                    error: error.message,
                    fieldErrors: { slug: error.message },
                },
                { status: 409 },
            );
        }

        console.error("Failed to create admin category", error);
        return Response.json(
            { error: "Не удалось создать категорию. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}
