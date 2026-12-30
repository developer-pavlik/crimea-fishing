import { notFound, redirect } from "next/navigation";
import { getAccessSession } from "@/lib/auth";
import { getPublicUserProfile, getUserProfileStats } from "@/lib/users";
import { getInitialProductPage } from "@/lib/products";
import {
  buildProfileProductsUrl,
  parseProfileFiltersFromRecord,
} from "@/lib/profile-filters";
import Profile from "@/components/Profile/Profile";
import ProfileCatalogToolbar from "@/components/ProfileCatalogToolbar/ProfileCatalogToolbar";
import InfiniteProductGrid from "@/components/InfiniteProductGrid/InfiniteProductGrid";
import ProductCatalogError from "@/components/ProductCatalogError/ProductCatalogError";
import styles from "@/components/Profile/Profile.module.scss";

export const metadata = {
  title: "Профиль | Мои товары",
};

type ProfilePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ProfilePage({ searchParams }: ProfilePageProps) {
  const [session, resolvedSearchParams] = await Promise.all([
    getAccessSession(),
    searchParams,
  ]);

  if (!session) {
    redirect("/");
  }

  const filters = parseProfileFiltersFromRecord(resolvedSearchParams, {
    allowStatus: true,
  });

  const [profile, stats, result] = await Promise.all([
    getPublicUserProfile(session.userId),
    getUserProfileStats(session.userId, true),
    getInitialProductPage({
      viewerId: session.userId,
      sellerId: session.userId,
      includeUnapproved: true,
      category: filters.condition,
      status: filters.status,
      search: filters.search,
    }),
  ]);

  if (!profile) {
    notFound();
  }

  const productsUrl = buildProfileProductsUrl("/api/profile/products", filters);

  return (
    <Profile profile={profile} stats={stats} isOwnProfile>
      <ProfileCatalogToolbar
        filters={filters}
        stats={stats}
        showStatusFilters
      />
      {result.ok ? (
        <InfiniteProductGrid
          key={`${productsUrl}:${session.userId}`}
          className={styles.productGrid}
          initialPage={result.page}
          productsUrl={productsUrl}
          isAuthenticated
          enableOwnerActions
        />
      ) : (
        <ProductCatalogError />
      )}
    </Profile>
  );
}
