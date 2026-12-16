import { getAdminActor } from "@/lib/admin-user-restrictions";
import {
    getModerationSettings,
    updateModerationSettings,
} from "@/lib/moderation";
import { canManageModerationSettings } from "@/types/admin-products";

async function requireModerationSettingsAdmin() {
    const actorResult = await getAdminActor();

    if (actorResult.status === "unauthorized") {
        return {
            ok: false as const,
            response: Response.json(
                { error: "Необходимо войти в аккаунт." },
                { status: 401 },
            ),
        };
    }

    if (
        actorResult.status === "forbidden" ||
        !canManageModerationSettings(actorResult.actor.role)
    ) {
        return {
            ok: false as const,
            response: Response.json(
                { error: "Недостаточно прав для управления настройками модерации." },
                { status: 403 },
            ),
        };
    }

    return { ok: true as const, actor: actorResult.actor };
}

export async function GET() {
    try {
        const auth = await requireModerationSettingsAdmin();
        if (!auth.ok) {
            return auth.response;
        }

        const settings = await getModerationSettings();
        return Response.json(settings);
    } catch (error) {
        console.error("Failed to load moderation settings", error);
        return Response.json(
            { error: "Не удалось загрузить настройки модерации." },
            { status: 500 },
        );
    }
}

export async function PATCH(request: Request) {
    try {
        const auth = await requireModerationSettingsAdmin();
        if (!auth.ok) {
            return auth.response;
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

        if (
            !body ||
            typeof body !== "object" ||
            !("productModerationEnabled" in body) ||
            typeof body.productModerationEnabled !== "boolean" ||
            !("remoderateOnEdit" in body) ||
            typeof body.remoderateOnEdit !== "boolean"
        ) {
            return Response.json(
                { error: "Некорректные параметры настроек модерации." },
                { status: 400 },
            );
        }

        const updated = await updateModerationSettings(
            {
                productModerationEnabled: body.productModerationEnabled,
                remoderateOnEdit: body.remoderateOnEdit,
            },
            auth.actor.id,
        );

        return Response.json(updated);
    } catch (error) {
        console.error("Failed to update moderation settings", error);
        return Response.json(
            { error: "Не удалось сохранить настройки модерации. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}
