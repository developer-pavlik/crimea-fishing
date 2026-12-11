import {
    AdminRestrictionForbiddenError,
    AdminRestrictionNotFoundError,
    AdminUserNotFoundError,
    getAdminActor,
    revokeAdminUserRestriction,
} from "@/lib/admin-user-restrictions";

type RevokeRestrictionRouteContext = {
    params: Promise<{ id: string; restrictionId: string }>;
};

export async function DELETE(
    _request: Request,
    { params }: RevokeRestrictionRouteContext,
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
                { error: "Недостаточно прав для снятия ограничений." },
                { status: 403 },
            );
        }

        const { id, restrictionId } = await params;
        await revokeAdminUserRestriction({
            targetUserId: id,
            restrictionId,
            actor: actorResult.actor,
        });

        return Response.json({ ok: true });
    } catch (error) {
        if (
            error instanceof AdminUserNotFoundError ||
            error instanceof AdminRestrictionNotFoundError
        ) {
            return Response.json({ error: error.message }, { status: 404 });
        }

        if (error instanceof AdminRestrictionForbiddenError) {
            return Response.json({ error: error.message }, { status: 403 });
        }

        console.error("Failed to revoke admin user restriction", error);
        return Response.json(
            { error: "Не удалось снять ограничение. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}
