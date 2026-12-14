import {
    AdminBannerNotFoundError,
    deleteAdminBanner,
    getBannerAdminActor,
    toggleAdminBannerActive,
    updateAdminBanner,
} from "@/lib/admin-banners";
import { validateAdminBannerPayload } from "@/types/admin-banners";

interface RouteContext {
    params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
    try {
        const actorResult = await getBannerAdminActor();

        if (actorResult.status === "unauthorized") {
            return Response.json(
                { error: "Необходимо войти в аккаунт." },
                { status: 401 },
            );
        }

        if (actorResult.status === "forbidden") {
            return Response.json(
                { error: "Недостаточно прав для редактирования баннера." },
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

        const record = body as Record<string, unknown>;
        const keys = Object.keys(record);
        const { id } = await context.params;

        // Quick active toggle from the list switch
        if (keys.length === 1 && keys[0] === "isActive") {
            if (typeof record.isActive !== "boolean") {
                return Response.json(
                    { error: "Некорректное значение активности." },
                    { status: 400 },
                );
            }

            const item = await toggleAdminBannerActive(id, record.isActive);
            return Response.json({ item });
        }

        const validation = validateAdminBannerPayload({
            slot: record.slot,
            imageUrl: record.imageUrl,
            alt: record.alt,
            href: record.href,
            openInNewTab: record.openInNewTab,
            isActive: record.isActive,
            startsAt: record.startsAt,
            endsAt: record.endsAt,
        });

        if (!validation.ok) {
            return Response.json(
                {
                    error: validation.error,
                    fieldErrors: validation.fieldErrors,
                },
                { status: 400 },
            );
        }

        const item = await updateAdminBanner(id, validation.data);
        return Response.json({ item });
    } catch (error) {
        if (error instanceof AdminBannerNotFoundError) {
            return Response.json({ error: error.message }, { status: 404 });
        }

        console.error("Failed to update admin banner", error);
        return Response.json(
            { error: "Не удалось сохранить изменения баннера. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}

export async function DELETE(_request: Request, context: RouteContext) {
    try {
        const actorResult = await getBannerAdminActor();

        if (actorResult.status === "unauthorized") {
            return Response.json(
                { error: "Необходимо войти в аккаунт." },
                { status: 401 },
            );
        }

        if (actorResult.status === "forbidden") {
            return Response.json(
                { error: "Недостаточно прав для удаления баннера." },
                { status: 403 },
            );
        }

        const { id } = await context.params;
        const result = await deleteAdminBanner(id);
        return Response.json(result);
    } catch (error) {
        if (error instanceof AdminBannerNotFoundError) {
            return Response.json({ error: error.message }, { status: 404 });
        }

        console.error("Failed to delete admin banner", error);
        return Response.json(
            { error: "Не удалось удалить баннер. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}
