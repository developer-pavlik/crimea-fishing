import "server-only";

import { cache } from "react";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, sessions, userRestrictions, users } from "@/db/schema";
import { getAccessSession } from "@/lib/auth";
import { getModerationSettings, type ModerationSettings } from "@/lib/moderation";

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
  productsApprovedModeration: number;
  productsPendingModeration: number;
  productsRejectedModeration: number;
  restrictedUsers: number;
}

export interface DashboardDynamicsPoint {
  date: string;
  products: number;
  users: number;
}

export interface DashboardSystemStatus {
  moderation: ModerationSettings;
  distribution: {
    approved: number;
    pending: number;
    rejected: number;
  };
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

/** Проверяет доступ к дашборду (moderator/admin/superadmin) с кэшированием на запрос. */
const hasDashboardAccess = cache(async () =>
  hasSessionWithRoles(DASHBOARD_METRICS_ROLES),
);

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
    if (!(await hasDashboardAccess())) {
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
          approvedModeration: sql<string>`count(*) filter (where ${products.moderationStatus} = 'approved')`,
          pendingModeration: sql<string>`count(*) filter (where ${products.moderationStatus} = 'pending')`,
          rejectedModeration: sql<string>`count(*) filter (where ${products.moderationStatus} = 'rejected')`,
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
      productsApprovedModeration: Number(productsRow.approvedModeration),
      productsPendingModeration: Number(productsRow.pendingModeration),
      productsRejectedModeration: Number(productsRow.rejectedModeration),
      restrictedUsers: Number(restrictionsRow.restrictedUsers),
    };
  } catch (error) {
    console.error("Failed to load dashboard metrics", error);
    return null;
  }
});

/**
 * Возвращает ежедневную динамику новых объявлений и пользователей
 * за последние 30 календарных дней по Europe/Moscow (включая сегодня).
 */
export const getDashboardDynamics = cache(
  async (): Promise<DashboardDynamicsPoint[] | null> => {
    try {
      if (!(await hasDashboardAccess())) {
        return null;
      }

      const result = await db.execute<{
        date: string;
        products: number | string;
        users: number | string;
      }>(sql`
        with bounds as (
          select (now() at time zone 'Europe/Moscow')::date as today
        ),
        days as (
          select generate_series(
            (select today from bounds) - interval '29 days',
            (select today from bounds),
            interval '1 day'
          )::date as day
        ),
        product_counts as (
          select
            (${products.createdAt} at time zone 'Europe/Moscow')::date as day,
            count(*)::int as cnt
          from ${products}
          where ${products.createdAt} >= (
            ((select today from bounds) - interval '29 days')::timestamp at time zone 'Europe/Moscow'
          )
          group by 1
        ),
        user_counts as (
          select
            (${users.createdAt} at time zone 'Europe/Moscow')::date as day,
            count(*)::int as cnt
          from ${users}
          where ${users.createdAt} >= (
            ((select today from bounds) - interval '29 days')::timestamp at time zone 'Europe/Moscow'
          )
          group by 1
        )
        select
          to_char(d.day, 'YYYY-MM-DD') as date,
          coalesce(p.cnt, 0)::int as products,
          coalesce(u.cnt, 0)::int as users
        from days d
        left join product_counts p on p.day = d.day
        left join user_counts u on u.day = d.day
        order by d.day asc
      `);

      return result.rows.map((row) => ({
        date: String(row.date),
        products: Number(row.products),
        users: Number(row.users),
      }));
    } catch (error) {
      console.error("Failed to load dashboard dynamics", error);
      return null;
    }
  },
);

/**
 * Возвращает состояние модерации и распределение объявлений по статусам
 * для блока «Состояние системы» на главной странице админ-панели.
 */
export const getDashboardSystemStatus = cache(
  async (): Promise<DashboardSystemStatus | null> => {
    try {
      if (!(await hasDashboardAccess())) {
        return null;
      }

      const [metrics, moderation] = await Promise.all([
        getDashboardMetrics(),
        getModerationSettings(),
      ]);

      if (!metrics) {
        return null;
      }

      return {
        moderation,
        distribution: {
          approved: metrics.productsApprovedModeration,
          pending: metrics.productsPendingModeration,
          rejected: metrics.productsRejectedModeration,
        },
      };
    } catch (error) {
      console.error("Failed to load dashboard system status", error);
      return null;
    }
  },
);
