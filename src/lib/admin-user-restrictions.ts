import "server-only";

import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { sessions, userRestrictions, users } from "@/db/schema";
import { getAccessSession } from "@/lib/auth";
import { UUID_PATTERN } from "@/lib/products";
import {
    canManageUserRestrictions,
    type AdminUserRestrictionDuration,
    type AdminUserRestrictionItem,
    type AdminUserRestrictionsResponse,
    type AdminUserRestrictionType,
    type AdminUserRole,
} from "@/types/admin-users";

const ADMIN_ACCESS_ROLES: AdminUserRole[] = [
    "moderator",
    "admin",
    "superadmin",
];

const DURATION_MS: Record<
    Exclude<AdminUserRestrictionDuration, "permanent">,
    number
> = {
    "24h": 24 * 60 * 60 * 1000,
    "7d": 7 * 24 * 60 * 60 * 1000,
    "30d": 30 * 24 * 60 * 60 * 1000,
};

export interface AdminActor {
    id: string;
    role: AdminUserRole;
    username: string | null;
}

export type AdminActorResult =
    | { status: "ok"; actor: AdminActor }
    | { status: "unauthorized" }
    | { status: "forbidden" };

export class AdminUserNotFoundError extends Error {
    constructor() {
        super("Пользователь не найден.");
        this.name = "AdminUserNotFoundError";
    }
}

export class AdminRestrictionForbiddenError extends Error {
    constructor() {
        super("Недостаточно прав для управления ограничениями этого пользователя.");
        this.name = "AdminRestrictionForbiddenError";
    }
}

export class AdminRestrictionAlreadyActiveError extends Error {
    constructor() {
        super("Это ограничение уже активно для данного пользователя.");
        this.name = "AdminRestrictionAlreadyActiveError";
    }
}

export class AdminRestrictionNotFoundError extends Error {
    constructor() {
        super("Активное ограничение не найдено или уже снято.");
        this.name = "AdminRestrictionNotFoundError";
    }
}

function formatIssuerName(
    username: string | null | undefined,
    id: string | null | undefined,
): string | null {
    const trimmed = username?.trim();
    if (trimmed) {
        return trimmed;
    }

    if (id) {
        return `#${id.slice(0, 8)}`;
    }

    return null;
}

export async function getAdminActor(): Promise<AdminActorResult> {
    const claims = await getAccessSession();

    if (!claims) {
        return { status: "unauthorized" };
    }

    const [row] = await db
        .select({
            id: users.id,
            role: users.role,
            username: users.username,
        })
        .from(sessions)
        .innerJoin(users, eq(users.id, sessions.userId))
        .where(
            and(
                eq(sessions.id, claims.sessionId),
                eq(sessions.userId, claims.userId),
                gt(sessions.expiresAt, new Date()),
            ),
        )
        .limit(1);

    if (!row) {
        return { status: "unauthorized" };
    }

    if (!ADMIN_ACCESS_ROLES.includes(row.role)) {
        return { status: "forbidden" };
    }

    return {
        status: "ok",
        actor: {
            id: row.id,
            role: row.role,
            username: row.username,
        },
    };
}

async function getTargetUser(
    targetUserId: string,
): Promise<{ id: string; role: AdminUserRole }> {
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

    return target;
}

export async function getAdminUserRestrictions(
    targetUserId: string,
    actor: AdminActor,
): Promise<AdminUserRestrictionsResponse> {
    const target = await getTargetUser(targetUserId);
    const canManage = canManageUserRestrictions(
        actor.id,
        actor.role,
        target.id,
        target.role,
    );

    const issuer = alias(users, "issuer");

    const rows = await db
        .select({
            id: userRestrictions.id,
            type: userRestrictions.type,
            reason: userRestrictions.reason,
            expiresAt: userRestrictions.expiresAt,
            createdAt: userRestrictions.createdAt,
            createdBy: userRestrictions.createdBy,
            issuerUsername: issuer.username,
        })
        .from(userRestrictions)
        .leftJoin(issuer, eq(issuer.id, userRestrictions.createdBy))
        .where(
            and(
                eq(userRestrictions.userId, target.id),
                isNull(userRestrictions.revokedAt),
                or(
                    isNull(userRestrictions.expiresAt),
                    gt(userRestrictions.expiresAt, sql`now()`),
                ),
            ),
        )
        .orderBy(desc(userRestrictions.createdAt));

    return {
        canManage,
        items: rows.map((row) => ({
            id: row.id,
            type: row.type,
            reason: row.reason,
            expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
            createdAt: row.createdAt.toISOString(),
            createdByName: formatIssuerName(row.issuerUsername, row.createdBy),
        })),
    };
}

export async function createAdminUserRestriction({
    targetUserId,
    actor,
    type,
    duration,
    reason,
}: {
    targetUserId: string;
    actor: AdminActor;
    type: AdminUserRestrictionType;
    duration: AdminUserRestrictionDuration;
    reason: string | null;
}): Promise<AdminUserRestrictionItem> {
    const target = await getTargetUser(targetUserId);

    if (
        !canManageUserRestrictions(
            actor.id,
            actor.role,
            target.id,
            target.role,
        )
    ) {
        throw new AdminRestrictionForbiddenError();
    }

    const now = new Date();
    const expiresAt =
        duration === "permanent"
            ? null
            : new Date(now.getTime() + DURATION_MS[duration]);

    const created = await db.transaction(async (tx) => {
        const [existing] = await tx
            .select({
                id: userRestrictions.id,
                expiresAt: userRestrictions.expiresAt,
            })
            .from(userRestrictions)
            .where(
                and(
                    eq(userRestrictions.userId, target.id),
                    eq(userRestrictions.type, type),
                    isNull(userRestrictions.revokedAt),
                ),
            )
            .limit(1);

        if (existing) {
            if (existing.expiresAt === null || existing.expiresAt > now) {
                throw new AdminRestrictionAlreadyActiveError();
            }

            // Закрываем истёкшую запись, чтобы соблюсти уникальный индекс одной открытой записи на тип.
            await tx
                .update(userRestrictions)
                .set({
                    revokedAt: existing.expiresAt,
                })
                .where(eq(userRestrictions.id, existing.id));
        }

        const [inserted] = await tx
            .insert(userRestrictions)
            .values({
                userId: target.id,
                type,
                reason,
                expiresAt,
                createdBy: actor.id,
                createdAt: now,
            })
            .returning({
                id: userRestrictions.id,
                type: userRestrictions.type,
                reason: userRestrictions.reason,
                expiresAt: userRestrictions.expiresAt,
                createdAt: userRestrictions.createdAt,
            });

        return inserted;
    });

    return {
        id: created.id,
        type: created.type,
        reason: created.reason,
        expiresAt: created.expiresAt ? created.expiresAt.toISOString() : null,
        createdAt: created.createdAt.toISOString(),
        createdByName: formatIssuerName(actor.username, actor.id),
    };
}

export async function revokeAdminUserRestriction({
    targetUserId,
    restrictionId,
    actor,
}: {
    targetUserId: string;
    restrictionId: string;
    actor: AdminActor;
}): Promise<void> {
    if (!UUID_PATTERN.test(restrictionId)) {
        throw new AdminRestrictionNotFoundError();
    }

    const target = await getTargetUser(targetUserId);

    if (
        !canManageUserRestrictions(
            actor.id,
            actor.role,
            target.id,
            target.role,
        )
    ) {
        throw new AdminRestrictionForbiddenError();
    }

    const [revoked] = await db
        .update(userRestrictions)
        .set({
            revokedAt: new Date(),
            revokedBy: actor.id,
        })
        .where(
            and(
                eq(userRestrictions.id, restrictionId),
                eq(userRestrictions.userId, target.id),
                isNull(userRestrictions.revokedAt),
                or(
                    isNull(userRestrictions.expiresAt),
                    gt(userRestrictions.expiresAt, sql`now()`),
                ),
            ),
        )
        .returning({ id: userRestrictions.id });

    if (!revoked) {
        throw new AdminRestrictionNotFoundError();
    }
}
