import type { Metadata } from 'next';
import AdminProducts from '@/components/AdminProducts/AdminProducts';

export const metadata: Metadata = {
    title: 'Продукты — Админ-панель',
};

export default function AdminProductsPage({
    searchParams,
}: {
    searchParams: Promise<{
        seller?: string | string[];
        status?: string | string[];
        visibility?: string | string[];
    }>;
}) {
    return <AdminProducts searchParams={searchParams} />;
}
