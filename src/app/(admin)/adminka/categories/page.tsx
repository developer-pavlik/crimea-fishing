import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AdminCategories from "@/components/AdminCategories/AdminCategories";
import {
    getAdminCategories,
    getCategoryAdminActor,
} from "@/lib/admin-categories";

export const metadata: Metadata = {
    title: "Категории — Админ-панель",
};

export default async function AdminCategoriesPage() {
    const actorResult = await getCategoryAdminActor();

    if (actorResult.status === "unauthorized") {
        redirect("/");
    }

    if (actorResult.status === "forbidden") {
        redirect("/adminka");
    }

    const categories = await getAdminCategories();

    return <AdminCategories initialCategories={categories} />;
}
