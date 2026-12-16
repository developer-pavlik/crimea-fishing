import {
    AdminProductNotFoundError,
    moderateAdminProduct,
} from "@/lib/admin-products";
import { getAdminActor } from "@/lib/admin-user-restrictions";
import { UUID_PATTERN } from "@/lib/products";
import { MAX_MODERATION_REASON_LENGTH } from "@/types/admin-products";

interface RouteContext {
    params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteContext) {
    try {
        const actorResult = await getAdminActor();

        if (actorResult.status === "unauthorized") {
            return Response.json(
                { error: "Необходимо войти в аккаунт." },
                { status: 401 },
            );
        }

        if (actorResult.status === "forbidden") {
            return Response.json(
                { error: "Недостаточно прав для модерации товаров." },
                { status: 403 },
            );
        }

        const { id } = await params;
        if (!UUID_PATTERN.test(id)) {
            return Response.json(
                { error: "Некорректный идентификатор товара." },
                { status: 400 },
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
                { error: "Некорректное тело запроса." },
                { status: 400 },
            );
        }

        const status = "status" in body ? body.status : undefined;
        const reason = "reason" in body ? body.reason : undefined;

        if (status !== "approved" && status !== "rejected") {
            return Response.json(
                { error: "Укажите корректный статус модерации." },
                { status: 400 },
            );
        }

        if (
            reason !== undefined &&
            reason !== null &&
            (typeof reason !== "string" ||
                reason.trim().length > MAX_MODERATION_REASON_LENGTH)
        ) {
            return Response.json(
                {
                    error: `Причина отклонения не должна превышать ${MAX_MODERATION_REASON_LENGTH} символов.`,
                },
                { status: 400 },
            );
        }

        const result = await moderateAdminProduct({
            productId: id,
            status,
            reason: typeof reason === "string" ? reason : null,
            actorId: actorResult.actor.id,
        });

        return Response.json(result);
    } catch (error) {
        if (error instanceof AdminProductNotFoundError) {
            return Response.json({ error: error.message }, { status: 404 });
        }

        console.error("Failed to moderate admin product", error);
        return Response.json(
            { error: "Не удалось обновить статус модерации. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}
