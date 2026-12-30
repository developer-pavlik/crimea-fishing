import "server-only";

import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { favorites, products, users } from "@/db/schema";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface PublicUserProfile {
  id: string;
  username: string | null;
  photoUrl: string | null;
  city: string | null;
  about: string | null;
  createdAt: string | null;
}

export interface UserProfileStats {
  all: number;
  approved: number;
  pending: number;
  hidden: number;
  rejected: number;
  favorites: number;
}

export interface UpdateUserProfileData {
  username?: string;
  city?: string | null;
  about?: string | null;
}

export function isUserId(value: string) {
  return UUID_PATTERN.test(value);
}

export async function getPublicUserProfile(
  userId: string,
): Promise<PublicUserProfile | null> {
  if (!isUserId(userId)) {
    return null;
  }

  const [user] = await db
    .select({
      id: users.id,
      username: users.username,
      photoUrl: users.photoUrl,
      city: users.city,
      about: users.about,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    return null;
  }

  return {
    ...user,
    createdAt: user.createdAt ? user.createdAt.toISOString() : null,
  };
}

export async function getUserProfileStats(
  userId: string,
  includeOwnerStats: boolean,
): Promise<UserProfileStats> {
  if (!isUserId(userId)) {
    return {
      all: 0,
      approved: 0,
      pending: 0,
      hidden: 0,
      rejected: 0,
      favorites: 0,
    };
  }

  const [productCounts] = await db
    .select({
      all: sql<number>`count(*)::int`,
      approved: sql<number>`count(*) filter (where ${products.moderationStatus} = 'approved' and ${products.isHidden} = false)::int`,
      pending: sql<number>`count(*) filter (where ${products.moderationStatus} = 'pending')::int`,
      hidden: sql<number>`count(*) filter (where ${products.isHidden} = true)::int`,
      rejected: sql<number>`count(*) filter (where ${products.moderationStatus} = 'rejected')::int`,
    })
    .from(products)
    .where(eq(products.seller, userId));

  let favoritesCount = 0;

  if (includeOwnerStats) {
    const [favRow] = await db
      .select({
        count: sql<number>`count(*)::int`,
      })
      .from(favorites)
      .innerJoin(products, eq(favorites.productId, products.id))
      .where(
        and(
          eq(favorites.userId, userId),
          eq(products.moderationStatus, "approved"),
          eq(products.isHidden, false),
        ),
      );
    favoritesCount = favRow?.count ?? 0;
  }

  return {
    all: productCounts?.all ?? 0,
    approved: productCounts?.approved ?? 0,
    pending: productCounts?.pending ?? 0,
    hidden: productCounts?.hidden ?? 0,
    rejected: productCounts?.rejected ?? 0,
    favorites: favoritesCount,
  };
}

export async function updateUserProfile(
  userId: string,
  data: UpdateUserProfileData,
): Promise<PublicUserProfile | null> {
  if (!isUserId(userId)) {
    return null;
  }

  const [updated] = await db
    .update(users)
    .set(data)
    .where(eq(users.id, userId))
    .returning({
      id: users.id,
      username: users.username,
      photoUrl: users.photoUrl,
      city: users.city,
      about: users.about,
      createdAt: users.createdAt,
    });

  if (!updated) {
    return null;
  }

  return {
    ...updated,
    createdAt: updated.createdAt ? updated.createdAt.toISOString() : null,
  };
}
