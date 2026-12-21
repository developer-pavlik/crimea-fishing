import "server-only";

import { cache } from "react";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, sessions, userRestrictions, users } from "@/db/schema";
import { getAccessSession } from "@/lib/auth";

export interface UserMetrics {
  total: number;
  newWeekly: number;
  activeSellers: number;
  team: number;
}

export interface ProductMetrics {
  total: number;
  newWeekly: number;
  newCondition: number;
  usedCondition: number;
}

export interface DashboardMetrics {
  usersTotal: number;
  usersNewWeekly: number;
  activeSellers: number;
  productsTotal: number;
  productsNewWeekly: number;
  productsNewCondition: number;
  productsUsedCondition: number;
  productsPendingModeration: number;
  restrictedUsers: number;
}

const METRICS_ROLES = ["admin", "superadmin"];
const DASHBOARD_METRICS_ROLES = ["moderator", "admin", "superadmin"];

/** Проверяет access-токен, живую DB-сессию и роль (из БД) по переданному списку. */
async function hasSessionWithRoles(allowedRoles: readonly string[]) {
  const claims = await getAccessSession();

  if (!claims) {
    return false;
  }

  const [row] = await db
    .select({ role: users.role })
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

  return !!row && allowedRoles.includes(row.role);
}

/** Проверяет access-токен, живую DB-сессию и роль (из БД) админа/суперадмина. */
async function hasMetricsAccess() {
  return hasSessionWithRoles(METRICS_ROLES);
}

/**
 * Возвращает счётчики пользователей или null, если доступа нет / произошла ошибка.
 * Кэшируется только в рамках одного запроса.
 */
export const getUserMetrics = cache(async (): Promise<UserMetrics | null> => {
  try {
    if (!(await hasMetricsAccess())) {
      return null;
    }

    const [row] = await db
      .select({
        total: sql<string>`count(*)`,
        newWeekly: sql<string>`count(*) filter (where ${users.createdAt} >= now() - interval '7 days')`,
        team: sql<string>`count(*) filter (where ${users.role} in ('moderator', 'admin', 'superadmin'))`,
        activeSellers: sql<string>`(select count(distinct ${products.seller}) from ${products})`,
      })
      .from(users);

    return {
      total: Number(row.total),
      newWeekly: Number(row.newWeekly),
      team: Number(row.team),
      activeSellers: Number(row.activeSellers),
    };
  } catch (error) {
    console.error("Failed to load user metrics", error);
    return null;
  }
});

/**
 * Возвращает счётчики товаров или null, если доступа нет / произошла ошибка.
 * Кэшируется только в рамках одного запроса.
 */
export const getProductMetrics = cache(async (): Promise<ProductMetrics | null> => {
  try {
    if (!(await hasMetricsAccess())) {
      return null;
    }

    const [row] = await db
      .select({
        total: sql<string>`count(*)`,
        newWeekly: sql<string>`count(*) filter (where ${products.createdAt} >= now() - interval '7 days')`,
        newCondition: sql<string>`count(*) filter (where ${products.condition} = 'new')`,
        usedCondition: sql<string>`count(*) filter (where ${products.condition} = 'used')`,
      })
      .from(products);

    return {
      total: Number(row.total),
      newWeekly: Number(row.newWeekly),
      newCondition: Number(row.newCondition),
      usedCondition: Number(row.usedCondition),
    };
  } catch (error) {
    console.error("Failed to load product metrics", error);
    return null;
  }
});

/**
 * Возвращает сводные метрики для главной страницы админ-панели.
 * Доступно ролям moderator, admin, superadmin.
 * Кэшируется только в рамках одного запроса.
 */
export const getDashboardMetrics = cache(async (): Promise<DashboardMetrics | null> => {
  try {
    if (!(await hasSessionWithRoles(DASHBOARD_METRICS_ROLES))) {
      return null;
    }

    const now = new Date();

    const [[usersRow], [productsRow], [restrictionsRow]] = await Promise.all([
      db
        .select({
          total: sql<string>`count(*)`,
          newWeekly: sql<string>`count(*) filter (where ${users.createdAt} >= now() - interval '7 days')`,
        })
        .from(users),
      db
        .select({
          total: sql<string>`count(*)`,
          newWeekly: sql<string>`count(*) filter (where ${products.createdAt} >= now() - interval '7 days')`,
          newCondition: sql<string>`count(*) filter (where ${products.condition} = 'new')`,
          usedCondition: sql<string>`count(*) filter (where ${products.condition} = 'used')`,
          pendingModeration: sql<string>`count(*) filter (where ${products.moderationStatus} = 'pending')`,
          activeSellers: sql<string>`count(distinct ${products.seller})`,
        })
        .from(products),
      db
        .select({
          restrictedUsers: sql<string>`count(distinct ${userRestrictions.userId})`,
        })
        .from(userRestrictions)
        .where(
          and(
            isNull(userRestrictions.revokedAt),
            or(
              isNull(userRestrictions.expiresAt),
              gt(userRestrictions.expiresAt, now),
            ),
          ),
        ),
    ]);

    return {
      usersTotal: Number(usersRow.total),
      usersNewWeekly: Number(usersRow.newWeekly),
      activeSellers: Number(productsRow.activeSellers),
      productsTotal: Number(productsRow.total),
      productsNewWeekly: Number(productsRow.newWeekly),
      productsNewCondition: Number(productsRow.newCondition),
      productsUsedCondition: Number(productsRow.usedCondition),
      productsPendingModeration: Number(productsRow.pendingModeration),
      restrictedUsers: Number(restrictionsRow.restrictedUsers),
    };
  } catch (error) {
    console.error("Failed to load dashboard metrics", error);
    return null;
  }
});
