import {
    AdminUserNotFoundError,
    getAdminActor,
} from "@/lib/admin-user-restrictions";
import {
    AdminRoleForbiddenError,
    updateAdminUserRole,
} from "@/lib/admin-user-role";
import { isAdminUserRole } from "@/types/admin-users";

type UserRoleRouteContext = {
    params: Promise<{ id: string }>;
};

export async function PATCH(
    request: Request,
    { params }: UserRoleRouteContext,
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
                { error: "Недостаточно прав для управления ролями." },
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

        const rawRole = "role" in body ? body.role : undefined;

        if (typeof rawRole !== "string" || !isAdminUserRole(rawRole)) {
            return Response.json(
                { error: "Некорректная роль пользователя." },
                { status: 400 },
            );
        }

        const { id } = await params;
        const user = await updateAdminUserRole({
            targetUserId: id,
            actor: actorResult.actor,
            role: rawRole,
        });

        return Response.json({ user });
    } catch (error) {
        if (error instanceof AdminUserNotFoundError) {
            return Response.json({ error: error.message }, { status: 404 });
        }

        if (error instanceof AdminRoleForbiddenError) {
            return Response.json({ error: error.message }, { status: 403 });
        }

        console.error("Failed to update admin user role", error);
        return Response.json(
            { error: "Не удалось изменить роль. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}
