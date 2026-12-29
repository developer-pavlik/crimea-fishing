import { redirect } from "next/navigation";
import ProductForm from "@/components/ProductForm/ProductForm";
import { createProduct } from "@/actions/products";
import { getAccessSession } from "@/lib/auth";
import { getMenuCategories } from "@/lib/categories";

export const metadata = {
  title: "Добавить объявление о продаже снастей | Рыбацкая барахолка",
};

export default async function AddProductPage() {
  const [session, categories] = await Promise.all([
    getAccessSession(),
    getMenuCategories(),
  ]);
  if (!session) redirect("/login");

  async function handleSubmit(data: Parameters<typeof createProduct>[0]) {
    "use server";
    const result = await createProduct(data);
    if (result.success) redirect(`/product/${result.id}`);
    return {
      error:
        result.error === "unauthorized"
          ? "Требуется авторизация"
          : "Не удалось сохранить товар. Попробуйте ещё раз.",
    };
  }

  return <ProductForm categories={categories} onSubmit={handleSubmit} />;
}
