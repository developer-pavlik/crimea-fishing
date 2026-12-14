import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AdminBanners from "@/components/AdminBanners/AdminBanners";
import {
    getAdminBannersPageData,
    getBannerAdminActor,
} from "@/lib/admin-banners";

export const metadata: Metadata = {
    title: "Баннеры — Админ-панель",
};

export default async function AdminBannersPage() {
    const actorResult = await getBannerAdminActor();

    if (actorResult.status === "unauthorized") {
        redirect("/");
    }

    if (actorResult.status === "forbidden") {
        redirect("/adminka");
    }

    const { items, serverNowMs } = await getAdminBannersPageData();

    return <AdminBanners initialBanners={items} initialNowMs={serverNowMs} />;
}
