import {
    AdminRestrictionAlreadyActiveError,
    AdminRestrictionForbiddenError,
    AdminUserNotFoundError,
    createAdminUserRestriction,
    getAdminActor,
    getAdminUserRestrictions,
} from "@/lib/admin-user-restrictions";
import {
    ADMIN_USER_RESTRICTION_REASON_MAX_LENGTH,
    isAdminUserRestrictionDuration,
    isAdminUserRestrictionType,
    normalizeAdminUserRestrictionReason,
} from "@/types/admin-users";

type UserRestrictionsRouteContext = {
    params: Promise<{ id: string }>;
};

function isUniqueViolation(error: unknown): boolean {
    if (typeof error !== "object" || error === null) {
        return false;
    }

    if ("code" in error && error.code === "23505") {
        return true;
    }

    if ("cause" in error) {
        return isUniqueViolation(error.cause);
    }

    return false;
}

export async function GET(
    _request: Request,
    { params }: UserRestrictionsRouteContext,
) {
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
                { error: "Недостаточно прав для просмотра ограничений." },
                { status: 403 },
            );
        }

        const { id } = await params;
        const data = await getAdminUserRestrictions(id, actorResult.actor);
        return Response.json(data);
    } catch (error) {
        if (error instanceof AdminUserNotFoundError) {
            return Response.json({ error: error.message }, { status: 404 });
        }

        console.error("Failed to load admin user restrictions", error);
        return Response.json(
            { error: "Не удалось загрузить ограничения. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}

export async function POST(
    request: Request,
    { params }: UserRestrictionsRouteContext,
) {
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
                { error: "Недостаточно прав для управления ограничениями." },
                { status: 403 },
            );
        }

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return Response.json(
                { error: "Некорректное тело запроса." },
                { status: 400 },
            );
        }

        if (typeof body !== "object" || body === null) {
            return Response.json(
                { error: "Некорректное тело запроса." },
                { status: 400 },
            );
        }

        const rawType = "type" in body ? body.type : undefined;
        const rawDuration = "duration" in body ? body.duration : undefined;
        const rawReason = "reason" in body ? body.reason : undefined;

        if (typeof rawType !== "string" || !isAdminUserRestrictionType(rawType)) {
            return Response.json(
                { error: "Некорректный тип ограничения." },
                { status: 400 },
            );
        }

        if (
            typeof rawDuration !== "string" ||
            !isAdminUserRestrictionDuration(rawDuration)
        ) {
            return Response.json(
                { error: "Некорректный срок действия ограничения." },
                { status: 400 },
            );
        }

        if (
            rawReason !== undefined &&
            rawReason !== null &&
            typeof rawReason !== "string"
        ) {
            return Response.json(
                { error: "Некорректный формат причины ограничения." },
                { status: 400 },
            );
        }

        if (
            typeof rawReason === "string" &&
            rawReason.trim().length > ADMIN_USER_RESTRICTION_REASON_MAX_LENGTH
        ) {
            return Response.json(
                {
                    error: `Причина ограничения не должна превышать ${ADMIN_USER_RESTRICTION_REASON_MAX_LENGTH} символов.`,
                },
                { status: 400 },
            );
        }

        const reason = normalizeAdminUserRestrictionReason(
            typeof rawReason === "string" ? rawReason : null,
        );

        const { id } = await params;
        const item = await createAdminUserRestriction({
            targetUserId: id,
            actor: actorResult.actor,
            type: rawType,
            duration: rawDuration,
            reason,
        });

        return Response.json({ item }, { status: 201 });
    } catch (error) {
        if (error instanceof AdminUserNotFoundError) {
            return Response.json({ error: error.message }, { status: 404 });
        }

        if (error instanceof AdminRestrictionForbiddenError) {
            return Response.json({ error: error.message }, { status: 403 });
        }

        if (
            error instanceof AdminRestrictionAlreadyActiveError ||
            isUniqueViolation(error)
        ) {
            return Response.json(
                { error: "Это ограничение уже активно для данного пользователя." },
                { status: 409 },
            );
        }

        console.error("Failed to create admin user restriction", error);
        return Response.json(
            { error: "Не удалось применить ограничение. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}
