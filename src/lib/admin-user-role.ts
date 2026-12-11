import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
    AdminUserNotFoundError,
    type AdminActor,
} from "@/lib/admin-user-restrictions";
import { UUID_PATTERN } from "@/lib/products";
import {
    canAssignUserRole,
    canManageUserRole,
    type AdminUserRole,
} from "@/types/admin-users";

export class AdminRoleForbiddenError extends Error {
    constructor(
        message = "Недостаточно прав для изменения роли этого пользователя.",
    ) {
        super(message);
        this.name = "AdminRoleForbiddenError";
    }
}

export async function updateAdminUserRole({
    targetUserId,
    actor,
    role,
}: {
    targetUserId: string;
    actor: AdminActor;
    role: AdminUserRole;
}): Promise<{ id: string; role: AdminUserRole }> {
    if (!UUID_PATTERN.test(targetUserId)) {
        throw new AdminUserNotFoundError();
    }

    const [target] = await db
        .select({
            id: users.id,
            role: users.role,
        })
        .from(users)
        .where(eq(users.id, targetUserId))
        .limit(1);

    if (!target) {
        throw new AdminUserNotFoundError();
    }

    if (!canManageUserRole(actor.id, actor.role, target.id, target.role)) {
        throw new AdminRoleForbiddenError();
    }

    if (!canAssignUserRole(actor.role, role)) {
        throw new AdminRoleForbiddenError(
            "Недостаточно прав для назначения выбранной роли.",
        );
    }

    if (target.role === role) {
        return {
            id: target.id,
            role: target.role,
        };
    }

    const [updated] = await db
        .update(users)
        .set({ role })
        .where(eq(users.id, target.id))
        .returning({
            id: users.id,
            role: users.role,
        });

    if (!updated) {
        throw new AdminUserNotFoundError();
    }

    return updated;
}
