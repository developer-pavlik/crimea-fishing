import { notFound, redirect } from "next/navigation";
import InfiniteProductGrid from "@/components/InfiniteProductGrid/InfiniteProductGrid";
import ProductCatalogError from "@/components/ProductCatalogError/ProductCatalogError";
import Profile from "@/components/Profile/Profile";
import ProfileCatalogToolbar from "@/components/ProfileCatalogToolbar/ProfileCatalogToolbar";
import { getAccessSession } from "@/lib/auth";
import { getInitialProductPage } from "@/lib/products";
import {
  buildProfileProductsUrl,
  parseProfileFiltersFromRecord,
} from "@/lib/profile-filters";
import {
  getPublicUserProfile,
  getUserProfileStats,
  isUserId,
} from "@/lib/users";
import styles from "@/components/Profile/Profile.module.scss";

const userProductsBaseUrl = (userId: string) =>
  `/api/user/${encodeURIComponent(userId)}/products`;

export const metadata = {
  title: "Профиль пользователя",
};

type UserPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function UserPage({
  params,
  searchParams,
}: UserPageProps) {
  const [{ id }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);

  if (!isUserId(id)) {
    notFound();
  }

  const [profile, session] = await Promise.all([
    getPublicUserProfile(id),
    getAccessSession(),
  ]);

  if (!profile) {
    notFound();
  }

  if (session?.userId === profile.id) {
    redirect("/profile");
  }

  const filters = parseProfileFiltersFromRecord(resolvedSearchParams);
  const productsUrl = buildProfileProductsUrl(
    userProductsBaseUrl(profile.id),
    filters,
  );

  const [stats, result] = await Promise.all([
    getUserProfileStats(profile.id, false),
    getInitialProductPage({
      viewerId: session?.userId,
      sellerId: profile.id,
      category: filters.condition,
      search: filters.search,
    }),
  ]);

  return (
    <Profile profile={profile} stats={stats} isOwnProfile={false}>
      <ProfileCatalogToolbar filters={filters} stats={stats} />
      {result.ok ? (
        <InfiniteProductGrid
          key={`${productsUrl}:${session?.userId ?? "guest"}`}
          className={styles.productGrid}
          initialPage={result.page}
          productsUrl={productsUrl}
          isAuthenticated={Boolean(session)}
        />
      ) : (
        <ProductCatalogError />
      )}
    </Profile>
  );
}
