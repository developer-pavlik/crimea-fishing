import { and, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import ProductForm from "@/components/ProductForm/ProductForm";
import { updateProduct } from "@/actions/products";
import { db } from "@/db";
import { products, users } from "@/db/schema";
import { getAccessSession } from "@/lib/auth";
import { getMenuCategories } from "@/lib/categories";
import { canManageAnyProduct, isProductId } from "@/lib/products";
import type { ProductSpecificationRow } from "@/types/product-form";

interface EditProductPageProps {
  params: Promise<{ id: string }>;
}

export const metadata = {
  title: "Редактирование товара | Рыбацкая барахолка",
};

export default async function EditProductPage({ params }: EditProductPageProps) {
  const { id } = await params;
  if (!isProductId(id)) notFound();

  const session = await getAccessSession();
  if (!session) notFound();

  const [viewer] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  const where = canManageAnyProduct(viewer?.role)
    ? eq(products.id, id)
    : and(eq(products.id, id), eq(products.seller, session.userId));

  const [product, categories] = await Promise.all([
    db
      .select({
        id: products.id,
        title: products.title,
        categoryId: products.categoryId,
        price: products.price,
        condition: products.condition,
        imagesUrl: products.imagesUrl,
        description: products.description,
        specifications: products.specifications,
        deliveryMethods: products.deliveryMethods,
      })
      .from(products)
      .where(where)
      .limit(1)
      .then((rows) => rows[0]),
    getMenuCategories(),
  ]);

  if (!product) notFound();

  const specifications: ProductSpecificationRow[] = Object.entries(
    product.specifications && typeof product.specifications === "object" && !Array.isArray(product.specifications)
      ? product.specifications
      : {},
  ).map(([name, value]) => ({ name, value: String(value) }));

  async function handleSubmit(data: Parameters<typeof updateProduct>[1]) {
    "use server";
    const result = await updateProduct(id, data);
    if (result.success) redirect(`/product/${result.id}`);
    return {
      error:
        result.error === "unauthorized"
          ? "Требуется авторизация"
          : "Не удалось сохранить товар. Попробуйте ещё раз.",
    };
  }

  return (
    <ProductForm
      categories={categories}
      initialData={{
        id: product.id,
        title: product.title,
        categoryId: product.categoryId,
        price: product.price,
        isFree: product.price === 0,
        condition: product.condition,
        imagesUrl: product.imagesUrl,
        description: product.description ?? "",
        specifications,
        deliveryMethods: product.deliveryMethods,
      }}
      onSubmit={handleSubmit}
    />
  );
}
