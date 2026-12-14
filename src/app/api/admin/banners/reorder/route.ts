import {
    AdminBannerReorderConflictError,
    getBannerAdminActor,
    reorderAdminBanners,
} from "@/lib/admin-banners";
import { isBannerSlot } from "@/types/admin-banners";

export async function POST(request: Request) {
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
                { error: "Недостаточно прав для изменения порядка баннеров." },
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

        const payload = body as { slot?: unknown; orderedIds?: unknown };

        if (!isBannerSlot(payload.slot)) {
            return Response.json(
                { error: "Некорректный слот баннеров." },
                { status: 400 },
            );
        }

        if (
            !Array.isArray(payload.orderedIds) ||
            payload.orderedIds.some((id) => typeof id !== "string")
        ) {
            return Response.json(
                { error: "Передайте корректный список идентификаторов баннеров." },
                { status: 400 },
            );
        }

        const items = await reorderAdminBanners(
            payload.slot,
            payload.orderedIds as string[],
        );
        return Response.json({ items });
    } catch (error) {
        if (error instanceof AdminBannerReorderConflictError) {
            return Response.json({ error: error.message }, { status: 409 });
        }

        console.error("Failed to reorder admin banners", error);
        return Response.json(
            { error: "Не удалось сохранить порядок баннеров. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}
